/**
 * The pack played on screen: the same faces as the print, with the boxes,
 * counters and free texts made playable, the two flaps on the sides and a
 * dice roller. Used by the editor's test mode and by the web export.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { faceSizeMm, TEMPLATES, type Template } from '../config/formats';
import { faceDirectory } from '../model/hub';
import { packFormat, readingSheets, sheetLabel } from '../model/pack';
import { refNumbers } from '../model/refs';
import type { Pack, Sheet } from '../model/types';
import { packSheetOf, RenderContext, type PlayState, type PlayValue, type RenderContextValue, type ResolvedAsset } from '../render/context';
import { Face } from '../render/Face';

const MM_TO_PX = 96 / 25.4;

export interface PlayerView {
  sheet: Sheet;
  faces: number[];
  label: string;
}

/** Views in the order the player reads them: the cover, the sheets, then the rest of the chemise. */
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
  return [folder[0], ...sheets, ...folder.slice(1)];
}

/** Play state kept in the browser, by pack. */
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

/** Zoom so that the faces fill the width of their box. */
function useFitZoom(ref: { current: HTMLElement | null }, widthMm: number, max = 1): number {
  const [zoom, setZoom] = useState(0.6);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setZoom(Math.max(0.2, Math.min(max, (el.clientWidth - 8) / (widthMm * MM_TO_PX))));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, widthMm, max]);
  return zoom;
}

function Frame({ sheet, faceIndex, side, zoom }: { sheet: Sheet; faceIndex: number; side?: 'left' | 'right'; zoom: number }) {
  const size = (TEMPLATES[sheet.template] as Template).size;
  return (
    <div class={`face-frame${size ? ` face-frame--${size}` : ''}`} style={{ '--zoom': String(zoom) }}>
      <Face sheet={sheet} faceIndex={faceIndex} side={side} />
    </div>
  );
}

function Flap({ sheet, label, widthMm }: { sheet: Sheet; label: string; widthMm: number }) {
  const box = useRef<HTMLDivElement>(null);
  const zoom = useFitZoom(box, widthMm);
  return (
    <aside class="player-flap" aria-label={label} ref={box}>
      <Frame sheet={sheet} faceIndex={0} zoom={zoom} />
    </aside>
  );
}

const STATS = [
  { id: 'game:force', name: 'Force' },
  { id: 'game:agilite', name: 'Agilité' },
  { id: 'game:esprit', name: 'Esprit' },
];

/** Dice roller: 1d6 or 2d6, plus a characteristic and a modifier, against a difficulty. */
function Dice({ play }: { play: PlayState }) {
  const [stat, setStat] = useState('');
  const [mod, setMod] = useState(0);
  const [nd, setNd] = useState('');
  const [result, setResult] = useState<{ dice: number[]; total: number; verdict?: string } | null>(null);
  const roll = (n: number) => {
    const dice = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
    const value = stat ? Number(play.get(`res:${stat}`) ?? 1) : 0;
    const total = dice.reduce((a, b) => a + b, 0) + value + mod;
    const target = Number(nd);
    setResult({ dice, total, verdict: nd && Number.isFinite(target) ? (total >= target ? 'réussite' : 'échec') : undefined });
  };
  return (
    <div class="player-dice" role="group" aria-label="Dés">
      <label>
        Carac.
        <select value={stat} onChange={(e) => setStat(e.currentTarget.value)}>
          <option value="">Aucune</option>
          {STATS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Mod.
        <input type="number" value={mod} onInput={(e) => setMod(Number(e.currentTarget.value) || 0)} />
      </label>
      <label>
        ND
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

export function Player({ pack, resolveAsset, onClose }: { pack: Pack; resolveAsset: (path: string) => ResolvedAsset | undefined; onClose?: () => void }) {
  const [play, reset] = usePlayState(`editeur-journal/play/${pack.id}`);
  const views = useMemo(() => playerViews(pack), [pack]);
  const [index, setIndex] = useState(() => Math.min(1, views.length - 1));
  const view = views[Math.min(index, views.length - 1)];
  const format = packFormat(pack);
  const numbers = useMemo(() => refNumbers(pack), [pack]);
  const sheetInfo = useMemo(() => packSheetOf(pack), [pack]);
  const faces = useMemo(() => faceDirectory(pack), [pack]);
  // A renvoi opens the view that shows its face.
  const goto = useMemo(
    () => (sheetId: string, faceIndex: number) => {
      const i = views.findIndex((v) => v.sheet.id === sheetId && v.faces.includes(faceIndex));
      if (i >= 0) setIndex(i);
    },
    [views],
  );
  const ctx = useMemo<RenderContextValue>(
    () => ({ numbers, data: pack.data, nightRows: pack.nightRows, pack: sheetInfo, resolveAsset, play, faces, goto }),
    [numbers, pack.data, pack.nightRows, sheetInfo, resolveAsset, play, faces, goto],
  );

  const book = useRef<HTMLDivElement>(null);
  const size = (TEMPLATES[view.sheet.template] as Template).size;
  const zoom = useFitZoom(book, faceSizeMm(format, size).widthMm * view.faces.length, 1.2);
  const flapMm = faceSizeMm(format, 'flap').widthMm;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(views.length - 1, i + 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [views.length]);

  return (
    <RenderContext.Provider value={ctx}>
      <div class="player">
        <div class="player-bar">
          <strong>
            Pack {pack.number} · {pack.title || 'Sans titre'}
          </strong>
          <nav class="player-nav" aria-label="Pages">
            <button type="button" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Page précédente">
              ◀
            </button>
            <select value={index} onChange={(e) => setIndex(Number(e.currentTarget.value))} aria-label="Aller à">
              {views.map((v, i) => (
                <option key={i} value={i}>
                  {v.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(views.length - 1, i + 1))}
              disabled={index === views.length - 1}
              aria-label="Page suivante"
            >
              ▶
            </button>
          </nav>
          <button
            type="button"
            onClick={() => {
              if (confirm('Effacer toutes les cases, compteurs et notes de cette partie ?')) reset();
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
        <div class="player-main">
          <Flap sheet={pack.characterFlap} label="Rabat personnage" widthMm={flapMm} />
          <div class="player-book" ref={book}>
            <div class={`faces${view.faces.length > 1 ? ' spread' : ''}`}>
              {view.faces.map((f, i) => (
                <Frame key={view.sheet.faces[f].id} sheet={view.sheet} faceIndex={f} side={view.faces.length > 1 ? (i === 0 ? 'left' : 'right') : undefined} zoom={zoom} />
              ))}
            </div>
          </div>
          <Flap sheet={pack.questFlap} label="Rabat quêtes" widthMm={faceSizeMm(format, 'quest').widthMm} />
        </div>
        <Dice play={play} />
      </div>
    </RenderContext.Provider>
  );
}
