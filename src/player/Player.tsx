/**
 * The pack played on screen: the same faces as the print, with the boxes,
 * counters and free texts made playable, the two flaps on the sides and a
 * dice roller. Used by the editor's test mode and by the web export.
 *
 * A campaign is played the same way, as in the prototype: one tab per pack;
 * each pack keeps its own boxes and its page, while the character flap and
 * the shared resources of a hub (« Sel béni ») are the same in every pack.
 * A Renvoi vers une face or the Choix d'expédition opens the other pack.
 * In a hub, the locations still locked are greyed in the index until the
 * player reads the event that opens them (or an event of their day). Once
 * the return of an expedition has been read, its replacement sheets take the
 * place of the hub's (when their condition is ticked).
 */
import { wordsOf } from '../model/universe';
import type { ComponentChildren } from 'preact';
import { stacksPages } from '../layout/spread';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { faceSizeMm, TEMPLATES, type Template } from '../config/formats';
import { campaignIndex, crossKey, parseCrossKey, shortTitleOf } from '../model/campaign';
import { echoKey, faceDirectory } from '../model/hub';
import { packFormat, readingSheets, sheetEvent, sheetLabel, sheetLocation } from '../model/pack';
import { refNumbers } from '../model/refs';
import { aimAt, AIMS, findElement, plainName, playedName, sheetElements, startValue, testAims, testBonus } from '../model/player';
import type { Location, Pack, PackData, Sheet } from '../model/types';
import { numberLabel, packSheetOf, RenderContext, type PlayState, type PlayValue, type RenderContextValue, type ResolvedAsset } from '../render/context';
import { Face } from '../render/Face';

const MM_TO_PX = 96 / 25.4;

export interface PlayerView {
  sheet: Sheet;
  faces: number[];
  label: string;
  /** Hub: this sheet, from an expedition, has taken the place of the hub's (its id). */
  replaced?: { by: PlayedPack; id: string };
}

/** Views in the order the player reads them: the common creation sheet, the cover, the sheets, then the rest of the chemise. */
export function playerViews(pack: Pack): PlayerView[] {
  const viewsOf = (sheet: Sheet, name: string): PlayerView[] => {
    const layout = TEMPLATES[sheet.template].layout;
    let i = 0;
    return layout.map((entry) => {
      const faces = Array.isArray(entry) ? entry.map(() => i++) : [i++];
      const label = Array.isArray(entry) ? `Faces ${entry.map((e) => e.replace(/^\D+/, '')).join('–')}` : entry;
      return { sheet, faces, label: `${name} · ${label}` };
    });
  };
  const folder = viewsOf(pack.folder, 'Chemise');
  // A hub's sheets in the order of its groups (reference, locations, events).
  const sheets = readingSheets(pack)
    .filter((s) => s !== pack.folder)
    .flatMap((s) => viewsOf(s, sheetLabel(pack, s)));
  // An older pack may still hold its own creation sheet.
  const creation = pack.sheets.some((s) => s.role === 'creation') ? [] : viewsOf(pack.creationSheet, 'Création');
  return [...creation, folder[0], ...sheets, ...folder.slice(1)];
}

/** The page a pack opens on: the one after its cover. */
const firstPage = (views: PlayerView[]) => Math.min(views.length - 1, 1 + views.findIndex((v) => v.sheet.role === 'folder'));

/** Play state kept in the browser, by pack (or by campaign). */
function usePlayState(storageKey: string): [PlayState, () => void] {
  const [values, setValues] = useState<Record<string, PlayValue>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(values));
    } catch {
      // Private browsing: the game still plays, without being kept.
    }
  }, [storageKey, values]);
  const play = useMemo<PlayState>(() => ({ get: (k) => values[k], set: (k, v) => setValues((old) => ({ ...old, [k]: v })) }), [values]);
  return [play, () => setValues({})];
}

/** Zoom so that the faces fill the width of their box; the pages of a spread go one under the other in a narrow one. */
function useFitZoom(ref: { current: HTMLElement | null }, pageMm: number, max = 1, pages = 1): { zoom: number; stacked: boolean } {
  const [fit, setFit] = useState({ zoom: 0.6, stacked: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const stacked = stacksPages(el.clientWidth, pages);
      const widthMm = pageMm * (stacked ? 1 : pages);
      const zoom = Math.max(0.2, Math.min(max, (el.clientWidth - 8) / (widthMm * MM_TO_PX)));
      setFit((old) => (old.zoom === zoom && old.stacked === stacked ? old : { zoom, stacked }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, pageMm, max, pages]);
  return fit;
}

function Frame({ sheet, faceIndex, side, zoom }: { sheet: Sheet; faceIndex: number; side?: 'left' | 'right'; zoom: number }) {
  const size = (TEMPLATES[sheet.template] as Template).size;
  return (
    <div class={`face-frame${size ? ` face-frame--${size}` : ''}`} style={{ '--zoom': String(zoom) }}>
      <Face sheet={sheet} faceIndex={faceIndex} side={side} />
    </div>
  );
}

/** A flap beside the pages: small, or enlarged to be read and filled in. */
function Flap(props: { sheet: Sheet; label: string; widthMm: number; wide: boolean; onWide: () => void }) {
  const { sheet, label, widthMm, wide } = props;
  const box = useRef<HTMLDivElement>(null);
  const { zoom } = useFitZoom(box, widthMm, 1.2);
  return (
    <aside class="player-flap" aria-label={label} ref={box}>
      <button type="button" class="player-flap-size" aria-pressed={wide} onClick={props.onWide}>
        {label} · {wide ? 'réduire' : 'agrandir'}
      </button>
      <Frame sheet={sheet} faceIndex={0} zoom={zoom} />
    </aside>
  );
}

/** Dice roller: 1d6 or 2d6, plus a characteristic and a modifier, against a difficulty. */
function Dice({ play, data, children }: { play: PlayState; data: PackData; children?: ComponentChildren }) {
  // The elements that stand alone, those of each copy, and those of who holds a post.
  const elements = useMemo(() => testAims(data).filter((e) => !e.aim || !(e.aim.who in AIMS)), [data]);
  const recruits = sheetElements(data).filter((e) => e.test && e.aim && !e.aim.copy!.name.trim());
  const [stat, setStat] = useState('');
  const [mod, setMod] = useState(0);
  const [nd, setNd] = useState('');
  const [result, setResult] = useState<{ dice: number[]; total: number; verdict?: string } | null>(null);
  const roll = (n: number) => {
    const dice = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
    const element = [...elements, ...recruits].find((e) => e.id === stat);
    // A post: the copy that holds it now.
    const slot = element?.aim && data.player.find((e) => e.id === element.aim!.who);
    const holder = slot && String(play.get(`slot:${slot.id}`) ?? slot.holder ?? '');
    const key = holder ? aimAt(stat, holder) : stat;
    const rolled = findElement(data, key);
    const value = rolled && holder !== '' ? testBonus(rolled, Number(play.get(`res:${key}`) ?? startValue(rolled))) : 0;
    const total = dice.reduce((a, b) => a + b, 0) + value + mod;
    const target = Number(nd);
    setResult({ dice, total, verdict: nd && Number.isFinite(target) ? (total >= target ? 'réussite' : 'échec') : undefined });
  };
  return (
    <div class="player-dice" role="group" aria-label="Dés">
      {children}
      <label>
        Bonus
        <select value={stat} onChange={(e) => setStat(e.currentTarget.value)}>
          <option value="">Aucun</option>
          {[...elements, ...recruits].map((s) => (
            <option key={s.id} value={s.id}>
              {recruits.includes(s) ? `${plainName(s)} (${playedName(play, s.aim!.group, s.aim!.copy!)})` : s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Mod.
        <input type="number" value={mod} onInput={(e) => setMod(Number(e.currentTarget.value) || 0)} />
      </label>
      <label>
        {wordsOf(data).threshold}
        <input type="number" value={nd} placeholder="—" onInput={(e) => setNd(e.currentTarget.value)} />
      </label>
      <button type="button" onClick={() => roll(1)}>
        1d6
      </button>
      <button type="button" onClick={() => roll(2)}>
        2d6
      </button>
      <output class="player-roll" aria-live="polite">
        {result && (
          <>
            {result.dice.map((d, i) => (
              <span key={i} class="die">
                {d}
              </span>
            ))}
            <b>= {result.total}</b>
            {result.verdict && <span class={`verdict verdict--${result.verdict === 'réussite' ? 'ok' : 'ko'}`}>{result.verdict}</span>}
          </>
        )}
      </output>
    </div>
  );
}

/** A pack to play, with its images. */
export interface PlayedPack {
  pack: Pack;
  resolveAsset: (path: string) => ResolvedAsset | undefined;
}

/**
 * The state of one pack of a campaign: its keys are its own, except those of
 * the game (characteristics, PV, or) and the shared resources of a hub,
 * which every pack of the campaign reads and changes.
 */
export function packPlayState(shared: PlayState, pack: Pack): PlayState {
  const sharedIds = new Set(pack.data.resources.filter((r) => r.shared).map((r) => r.id));
  const map = (k: string) => {
    if (k.startsWith('res:')) {
      const id = k.slice(4);
      if (id.startsWith('game:')) return k;
      if (parseCrossKey(id)) return k;
      if (sharedIds.has(id)) return `res:${crossKey(pack.id, id)}`;
    }
    // The boxes, posts and names of the character sheet follow the player from pack to pack.
    if (/^(?:check:element|slot|name):game:/.test(k)) return k;
    return `${pack.id}|${k}`;
  };
  return { get: (k) => shared.get(map(k)), set: (k, v) => shared.set(map(k), v) };
}

/** Key of the latest day read on the day sheets. */
const DAY_READ = 'dayRead';

/** The day the player has reached: the latest event or day read (1 before any). */
function reachedDay(pack: Pack, play: PlayState): number {
  let day = Math.max(1, Number(play.get(DAY_READ) ?? 0));
  for (const sheet of pack.sheets) {
    const e = sheet.role === 'event' ? sheetEvent(pack, sheet) : undefined;
    if (e && play.get(`seen:${sheet.id}`) === true) day = Math.max(day, e.day);
  }
  return day;
}

/** The last day whose header is on the faces of a view. */
function latestDay(view: PlayerView): number {
  const days = view.faces.flatMap((i) => view.sheet.faces[i].blocks).map((b) => (b.type === 'dayHeader' ? b.params.day : 0));
  return Math.max(0, ...days);
}

/** A location is locked until its day, or until the player has read its event. */
export function isLocked(pack: Pack, play: PlayState, location: Location): boolean {
  if (location.lockKind === 'day') return reachedDay(pack, play) < location.lockDay;
  if (location.lockKind === 'event') {
    const sheet = pack.sheets.find((s) => s.role === 'event' && s.item === location.lockEvent);
    return !(sheet && play.get(`seen:${sheet.id}`) === true);
  }
  return false;
}

/** Key kept when the return sheet of an expedition is read: its rank among the returns. */
const RETURNED = 'returned';

/**
 * The replacement sheet in place of a location of a hub: of an expedition
 * whose return has been read, with its condition ticked. The last
 * expedition played wins.
 */
export function replacementFor(packs: PlayedPack[], shared: PlayState, hub: Pack, locationId: string | undefined): { sheet: Sheet; by: PlayedPack } | undefined {
  if (!locationId) return undefined;
  const ticked = (owner: Pack, sheet: Sheet) => {
    const c = sheet.condition;
    if (!c) return true;
    const pack = c.pack ? packs.find((p) => p.pack.id === c.pack)?.pack : owner;
    return !!pack && packPlayState(shared, pack).get(echoKey(c.id)) === c.outcome;
  };
  return packs
    .filter((p) => p.pack.links.hub?.pack === hub.id)
    .map((by) => ({ by, rank: Number(packPlayState(shared, by.pack).get(RETURNED) ?? 0) }))
    .filter((x) => x.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .flatMap(({ by }) => by.pack.sheets.filter((s) => s.role === 'replacement' && s.item === locationId && ticked(by.pack, s)).map((sheet) => ({ sheet, by })))[0];
}

/** Marks the return of an expedition as read. */
export function markReturned(packs: PlayedPack[], shared: PlayState, pack: Pack): void {
  const rank = (p: Pack) => Number(packPlayState(shared, p).get(RETURNED) ?? 0);
  if (!rank(pack)) packPlayState(shared, pack).set(RETURNED, 1 + Math.max(0, ...packs.map((p) => rank(p.pack))));
}

/** The views of a pack, the replaced locations of a hub with their new sheet (same faces, same place). */
export function campaignViews(packs: PlayedPack[], shared: PlayState, pack: Pack): PlayerView[] {
  return playerViews(pack).map((v) => {
    const now = pack.type === 'hub' && v.sheet.role === 'location' ? replacementFor(packs, shared, pack, v.sheet.item) : undefined;
    return now ? { ...v, sheet: now.sheet, label: `${v.label} · nouvelle feuille`, replaced: { by: now.by, id: v.sheet.id } } : v;
  });
}

const showsFace = (v: PlayerView, sheetId: string, faceIndex: number) => (v.sheet.id === sheetId || v.replaced?.id === sheetId) && v.faces.includes(faceIndex);

export function Player({
  packs,
  start,
  startFace,
  title,
  characterFlap,
  storageKey,
  onPack,
  onClose,
}: {
  packs: PlayedPack[];
  /** Id of the pack shown first. */
  start?: string;
  /** Face shown first, of the pack shown first; the page last read otherwise. */
  startFace?: { sheetId: string; faceIndex: number };
  /** Name of the campaign, shown when there are several packs. */
  title?: string;
  /** The game's character flap, the same in every pack. */
  characterFlap?: Sheet;
  /** Where the game is kept in the browser. */
  storageKey?: string;
  /** Called when another pack is shown (the web export applies its page format). */
  onPack?: (pack: Pack) => void;
  onClose?: () => void;
}) {
  const campaign = packs.length > 1;
  const [shared, reset] = usePlayState(storageKey ?? `editeur-journal/play/${packs[0].pack.id}`);
  const index = useMemo(() => (campaign ? campaignIndex(title ?? '', packs.map((p) => p.pack)) : undefined), [campaign, title, packs]);
  const [packId, setPackId] = useState(() => {
    const saved = shared.get('ui:pack');
    return packs.find((p) => p.pack.id === (start ?? saved))?.pack.id ?? packs[0].pack.id;
  });
  const played = packs.find((p) => p.pack.id === packId) ?? packs[0];
  const pack = played.pack;
  // A pack alone keeps the keys it always had.
  const play = useMemo(() => (campaign ? packPlayState(shared, pack) : shared), [campaign, shared, pack]);
  const views = useMemo(() => (campaign ? campaignViews(packs, shared, pack) : playerViews(pack)), [campaign, packs, shared, pack]);
  // Opened on a face: until the player turns a page.
  const [asked, setAsked] = useState(startFace);
  const askedIndex = asked ? views.findIndex((v) => showsFace(v, asked.sheetId, asked.faceIndex)) : -1;
  const saved = shared.get(`ui:view:${pack.id}`);
  // A new game opens on the creation sheet; once it has begun, another pack opens on its first page.
  const started = campaign && packs.some((p) => shared.get(`ui:view:${p.pack.id}`) !== undefined);
  const index_ = askedIndex >= 0 ? askedIndex : typeof saved === 'number' ? saved : started ? firstPage(views) : 0;
  const viewIndex = Math.max(0, Math.min(index_, views.length - 1));
  const view = views[viewIndex];
  const setIndex = (i: number | ((old: number) => number)) => {
    const next = typeof i === 'function' ? i(viewIndex) : i;
    setAsked(undefined);
    shared.set(`ui:view:${pack.id}`, Math.max(0, Math.min(views.length - 1, next)));
  };
  const showPack = (id: string, sheetId?: string, faceIndex = 0) => {
    const target = packs.find((p) => p.pack.id === id);
    if (!target) return;
    setAsked(undefined);
    shared.set('ui:pack', id);
    setPackId(id);
    if (sheetId) {
      const i = playerViews(target.pack).findIndex((v) => showsFace(v, sheetId, faceIndex));
      if (i >= 0) shared.set(`ui:view:${id}`, i);
    }
  };
  useEffect(() => onPack?.(pack), [pack, onPack]);
  // The sheets read so far: the events and the days open the locations.
  useEffect(() => {
    const day = view.sheet.role === 'day' ? latestDay(view) : 0;
    if (day > Number(play.get(DAY_READ) ?? 0)) play.set(DAY_READ, day);
    if (view.sheet.role === 'event' && play.get(`seen:${view.sheet.id}`) !== true) play.set(`seen:${view.sheet.id}`, true);
    if (campaign && view.sheet.role === 'return') markReturned(packs, shared, pack);
  }, [view.sheet, play, campaign, packs, shared, pack]);

  const format = packFormat(pack);
  const words = wordsOf(pack.data);
  const numbers = useMemo(() => refNumbers(pack), [pack]);
  const sheetInfo = useMemo(() => packSheetOf(pack, index), [pack, index]);
  const faces = useMemo(() => faceDirectory(pack, index), [pack, index]);
  // A renvoi opens the view that shows its face, in this pack or another one of the campaign.
  const goto = (sheetId: string, faceIndex: number) => {
    const i = views.findIndex((v) => showsFace(v, sheetId, faceIndex));
    if (i >= 0) return setIndex(i);
    const other = packs.find((p) => playerViews(p.pack).some((v) => v.sheet.id === sheetId));
    if (other) showPack(other.pack.id, sheetId, faceIndex);
  };
  const openPack = campaign ? (id: string) => showPack(id) : undefined;
  const locked = (l: Location) => isLocked(pack, play, l);
  const ctx: RenderContextValue = {
    numbers,
    data: pack.data,
    nightRows: pack.nightRows,
    pack: sheetInfo,
    resolveAsset: played.resolveAsset,
    campaign: index,
    play,
    faces,
    goto,
    openPack,
    locked,
  };
  // A replacement sheet is drawn with the data, numbers and boxes of its expedition.
  const owner = view.replaced?.by;
  const ownerCtx = useMemo<Partial<RenderContextValue> | undefined>(
    () =>
      owner && {
        numbers: refNumbers(owner.pack),
        data: owner.pack.data,
        nightRows: owner.pack.nightRows,
        pack: packSheetOf(owner.pack, index),
        resolveAsset: owner.resolveAsset,
        faces: faceDirectory(owner.pack, index),
        play: packPlayState(shared, owner.pack),
        locked: undefined,
      },
    [owner, index, shared],
  );
  // The character flap and the creation sheet are the same in every pack: their boxes are shared.
  const characterCtx: RenderContextValue = { ...ctx, play: shared };
  const viewCtx: RenderContextValue = view.sheet === pack.creationSheet ? characterCtx : ownerCtx ? { ...ctx, ...ownerCtx } : ctx;

  const [wide, setWide] = useState<'character' | 'quest'>();
  const toggleWide = (flap: 'character' | 'quest') => setWide(wide === flap ? undefined : flap);
  const book = useRef<HTMLDivElement>(null);
  const size = (TEMPLATES[view.sheet.template] as Template).size;
  const { zoom, stacked } = useFitZoom(book, faceSizeMm(format, size).widthMm, 1.2, view.faces.length);
  const flapMm = faceSizeMm(format, 'flap').widthMm;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      if (e.key === 'ArrowLeft') setIndex((i) => i - 1);
      if (e.key === 'ArrowRight') setIndex((i) => i + 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // On a narrow screen the flaps are under the pages: always one tap away.
  const jump = (flap?: string) => {
    const main = book.current?.parentElement;
    (flap ? main?.querySelector(`[aria-label="${flap}"]`) : main)?.scrollIntoView({ block: 'start' });
  };

  const lockedSheet = (sheet: Sheet) => {
    const l = sheet.role === 'location' ? sheetLocation(pack, sheet) : undefined;
    return !!(l && locked(l));
  };

  return (
    <RenderContext.Provider value={ctx}>
      <div class="player">
        <div class="player-bar">
          <strong>
            {campaign && title ? `${title} · ` : ''}
            {numberLabel(pack, index)} · {pack.title || 'Sans titre'}
          </strong>
          {campaign && (
            <nav class="player-packs" aria-label="Packs de la campagne">
              {packs.map((p) => (
                <button key={p.pack.id} type="button" aria-pressed={p.pack.id === pack.id} onClick={() => showPack(p.pack.id)}>
                  {shortTitleOf(p.pack) || 'Sans titre'}
                </button>
              ))}
            </nav>
          )}
          <nav class="player-nav" aria-label="Pages">
            <button type="button" onClick={() => setIndex((i) => i - 1)} disabled={viewIndex === 0} aria-label="Page précédente">
              ◀
            </button>
            <select value={viewIndex} onChange={(e) => setIndex(Number(e.currentTarget.value))} aria-label="Aller à">
              {views.map((v, i) => (
                <option key={i} value={i}>
                  {v.label}
                  {lockedSheet(v.sheet) ? ' · verrouillé' : ''}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setIndex((i) => i + 1)} disabled={viewIndex === views.length - 1} aria-label="Page suivante">
              ▶
            </button>
          </nav>
          <button
            type="button"
            onClick={() => {
              if (confirm(campaign ? 'Effacer toutes les cases, compteurs et notes de la campagne ?' : 'Effacer toutes les cases, compteurs et notes de cette partie ?')) reset();
            }}
          >
            Recommencer
          </button>
          {onClose && (
            <button type="button" onClick={onClose}>
              Quitter le mode test
            </button>
          )}
        </div>
        <div class={`player-main${wide ? ` player-main--${wide}` : ''}`}>
          <RenderContext.Provider value={characterCtx}>
            <Flap sheet={characterFlap ?? pack.characterFlap} label="Rabat personnage" widthMm={flapMm} wide={wide === 'character'} onWide={() => toggleWide('character')} />
          </RenderContext.Provider>
          <div class="player-book" ref={book}>
            <div class={`faces${view.faces.length > 1 ? ' spread' : ''}${stacked ? ' faces--stacked' : ''}${lockedSheet(view.sheet) ? ' faces--locked' : ''}`}>
              <RenderContext.Provider value={viewCtx}>
                {view.faces.map((f, i) => (
                  <Frame key={view.sheet.faces[f].id} sheet={view.sheet} faceIndex={f} side={view.faces.length > 1 ? (i === 0 ? 'left' : 'right') : undefined} zoom={zoom} />
                ))}
              </RenderContext.Provider>
            </div>
          </div>
          <Flap sheet={pack.questFlap} label="Rabat quêtes" widthMm={faceSizeMm(format, 'quest').widthMm} wide={wide === 'quest'} onWide={() => toggleWide('quest')} />
        </div>
        <Dice play={shared} data={pack.data}>
          <nav class="player-jump" aria-label="Aller aux rabats ou aux pages">
            <button type="button" onClick={() => jump('Rabat personnage')}>
              {words.character}
            </button>
            <button type="button" onClick={() => jump()}>
              Pages
            </button>
            <button type="button" onClick={() => jump('Rabat quêtes')}>
              {words.quests}
            </button>
          </nav>
        </Dice>
      </div>
    </RenderContext.Provider>
  );
}
