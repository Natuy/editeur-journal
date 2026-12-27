/**
 * Player elements (éléments du joueur): what the character sheet of a
 * campaign is made of — values, gauges, rows of boxes, boxes.
 * The author declares them once, at the level of the game (jeu.json); the
 * tests, fights, effects and flap components point to them by id.
 *
 * A pack being edited holds a copy in `data.player`, as it holds a copy of
 * the character flap: every function that reads the pack data reads them
 * there. This module holds their rules and imports nothing but types and
 * ids, so that any other module may use it.
 */
import { newId } from './ids';
import type { Block, GroupCopy, Pack, PackData, PlayerElement, PlayerElementKind } from './types';

export const PLAYER_KIND_LABELS: Record<PlayerElementKind, string> = {
  value: 'Valeur',
  gauge: 'Jauge',
  boxes: 'Bloc de cases',
  check: 'Case',
  group: 'Groupe',
  slot: 'Emplacement',
};

const BLANK: Omit<PlayerElement, 'id' | 'kind' | 'name'> = {
  words: '',
  start: 0,
  max: null,
  maxOf: '',
  atZero: 'none',
  overflow: '',
  boxes: 4,
  counts: 'ticked',
  test: false,
  tiers: [],
  object: false,
  money: false,
  reminder: '',
  map: 'mark',
};

/** Ids start with « game: »: a play on screen shares these values between the packs. */
export const PLAYER_PREFIX = 'game:';

export function playerElement(kind: PlayerElementKind, name: string, patch: Partial<PlayerElement> = {}): PlayerElement {
  return { id: PLAYER_PREFIX + newId(), kind, name, ...structuredClone(BLANK), ...patch };
}

/** An element read from a file, its missing settings filled in. */
export function completeElement(e: Partial<PlayerElement>): PlayerElement {
  // Always in the same order: two elements are compared, and files written, as JSON.
  const out: PlayerElement = { id: PLAYER_PREFIX + newId(), kind: 'value', name: '', ...structuredClone(BLANK), ...e };
  if (out.kind !== 'group') return out;
  return { ...out, members: (out.members ?? []).map(completeElement), copies: (out.copies ?? []).map((c) => groupCopy(c.name, c)) };
}

export const groupCopy = (name = '', patch: Partial<GroupCopy> = {}): GroupCopy => ({ id: newId(), name, starts: {}, ...patch });

/** The sheet of Creuxval, and of every game made before the elements could be declared. */
export function defaultPlayer(): PlayerElement[] {
  const stat = (id: string, name: string) => playerElement('boxes', name, { id, boxes: 4, start: 1, test: true });
  return [
    playerElement('gauge', 'PV', { id: 'game:pv', words: 'PV, PV', start: 10, maxOf: 'game:pvmax', atZero: 'defeat', map: 'none' }),
    playerElement('value', 'PV max', { id: 'game:pvmax', words: 'PV max, PV max', start: 10 }),
    stat('game:force', 'Force'),
    stat('game:agilite', 'Agilité'),
    stat('game:esprit', 'Esprit'),
    playerElement('value', 'Or', { id: 'game:or', words: "or, or, pièce d'or, pièces d'or", start: 8, money: true }),
    playerElement('value', 'Rations', { id: 'game:rations', words: 'ration, rations', start: 2 }),
    playerElement('gauge', 'Fatigue', { id: 'game:fatigue', words: 'fatigue, fatigue', max: 10, overflow: 'game:pv', map: 'quantity' }),
    playerElement('value', 'Torches', { id: 'game:torches', words: 'torche, torches', start: 1 }),
    playerElement('value', 'Charges de la torche', {
      id: 'game:charges',
      words: 'charge de torche, charges de torche, charge, charges, charge de la torche, charge de ta torche',
      start: 3,
    }),
    playerElement('value', 'Bandages', { id: 'game:bandages', words: 'bandage, bandages' }),
    playerElement('check', 'Pioche', { id: 'game:pioche', words: 'pioche, pioches', start: 1, object: true }),
    playerElement('check', 'Corde', { id: 'game:corde', words: 'corde, cordes', object: true }),
  ];
}

const DEFAULTS = defaultPlayer();

/** The characteristics were named, not pointed to, up to version 6 of the pack files. */
export const LEGACY_STATS: Record<string, string> = { Force: 'game:force', Agilité: 'game:agilite', Esprit: 'game:esprit' };

type Holder = Pick<PackData, 'player'>;

// ---- Aiming at a copy of a group ----

/**
 * An element of a group is named with the copy it is about: « id#who ».
 * `who` is the id of a copy, that of a slot (the copy that holds it), or:
 *   any    a copy the player chooses;
 *   actor  the one who made the test, or the attack;
 *   all    every copy.
 */
export const AIMS = { any: 'au choix', actor: 'qui agit', all: 'tous' } as const;

export const aimAt = (id: string, who: string): string => `${baseId(id)}#${who}`;
export const baseId = (id: string): string => id.split('#')[0];
export const whoOf = (id: string): string => id.split('#')[1] ?? '';

/** Name of a copy; a recruit goes by its place: « Équipage n° 3 ». */
export function copyName(group: PlayerElement, copy: GroupCopy): string {
  return copy.name.trim() || `${group.name} n° ${(group.copies ?? []).indexOf(copy) + 1}`;
}

/** Where a play keeps the name given to a recruit. */
export const copyNameKey = (copy: GroupCopy): string => `name:game:${copy.id}`;

/** Name of a copy in a play: the one the player gave to a recruit. */
export function playedName(play: { get(k: string): unknown }, group: PlayerElement, copy: GroupCopy): string {
  const given = play.get(copyNameKey(copy));
  return copy.name.trim() || (typeof given === 'string' && given.trim()) || copyName(group, copy);
}

const lowerFirst = (name: string) => (/^\p{Lu}{2}/u.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/** Who an aim is about, as the pages print it: « Mara », « poste de tir », « au choix »; undefined when it no longer exists. */
export function whoLabel(data: Holder, group: PlayerElement, who: string): string | undefined {
  if (who in AIMS) return AIMS[who as keyof typeof AIMS];
  const copy = group.copies?.find((c) => c.id === who);
  if (copy) return copyName(group, copy);
  const slot = data.player.find((e) => e.id === who && e.kind === 'slot' && e.group === group.id);
  return slot && (lowerFirst(slot.name.trim()) || '?');
}

/** The copy an aim starts with: its own, the holder of its slot, or the one with the best bonus. */
function copyAimed(data: Holder, group: PlayerElement, member: PlayerElement, who: string): GroupCopy | undefined {
  const copies = group.copies ?? [];
  const holder = data.player.find((e) => e.id === who)?.holder;
  const named = copies.find((c) => c.id === who || (holder && c.id === holder));
  const bonus = (c: GroupCopy) => testBonus(member, startValue({ ...member, start: c.starts[member.id] ?? member.start }));
  return named ?? copies.reduce<GroupCopy | undefined>((best, c) => (best && bonus(best) >= bonus(c) ? best : c), undefined);
}

/** Whether an id leaves open which copy it is about: what is computed from it is approximate. */
export function isOpenAim(data: Holder, id: string): boolean {
  const aim = whoOf(id) ? findElement(data, id)?.aim : undefined;
  return !!aim && !aim.group.copies?.some((c) => c.id === aim.who);
}

/** An element by its id; one of a group comes named and valued for the copy it aims at. */
export function findElement(data: Holder, id: string): PlayerElement | undefined {
  const who = whoOf(id);
  if (!who) return data.player.find((e) => e.id === id);
  const base = baseId(id);
  for (const group of data.player) {
    const member = group.members?.find((m) => m.id === base);
    if (!member) continue;
    const label = whoLabel(data, group, who);
    if (label === undefined) return undefined;
    const copy = copyAimed(data, group, member, who);
    const near = (other: string) => (other && group.members!.some((m) => m.id === other) ? aimAt(other, who) : other);
    return {
      ...member,
      id,
      name: `${member.name.trim() || '?'} (${label})`,
      words: writtenForms(member).join(', '),
      start: copy?.starts[member.id] ?? member.start,
      maxOf: near(member.maxOf),
      overflow: near(member.overflow),
      absent: group.absent,
      aim: { group, member, who, copy },
    };
  }
  return undefined;
}

/** Elements that stand alone: neither a group nor a slot. */
export const simpleElements = (data: Holder): PlayerElement[] => data.player.filter((e) => e.kind !== 'group' && e.kind !== 'slot');

const membersFor = (data: Holder, whos: (group: PlayerElement) => string[]): PlayerElement[] =>
  data.player.flatMap((g) => (g.kind === 'group' ? whos(g).flatMap((who) => (g.members ?? []).flatMap((m) => findElement(data, aimAt(m.id, who)) ?? [])) : []));

/** Everything the sheet holds a value for: the elements that stand alone, and those of each copy. */
export const sheetElements = (data: Holder): PlayerElement[] => [...simpleElements(data), ...membersFor(data, (g) => (g.copies ?? []).map((c) => c.id))];

/** Every element once, as the menus list them: those of a group aim at a copy « au choix ». */
export const elementChoices = (data: Holder): PlayerElement[] => [...simpleElements(data), ...membersFor(data, () => ['any'])];

/** Name in a menu, where the copy is chosen apart: « Tir · Équipage ». */
export const menuName = (e: PlayerElement): string => (e.aim ? `${e.aim.member.name} · ${e.aim.group.name}` : e.name);

/** Name without the copy: « Tir ». */
export const plainName = (e: PlayerElement): string => (e.aim?.member ?? e).name;

/** Whom an element of a group may aim at; `all` and `actor` only make sense for what a test or a fight brings. */
export function aimChoices(data: Holder, id: string, use: 'test' | 'effect' | 'life'): { who: string; label: string }[] {
  const group = findElement(data, id)?.aim?.group ?? data.player.find((g) => g.members?.some((m) => m.id === baseId(id)));
  if (!group) return [];
  return [
    { who: 'any', label: 'au choix du joueur' },
    ...(use === 'test' ? [] : [{ who: 'actor', label: use === 'life' ? 'celui qui attaque' : 'celui qui a fait le test ou l’attaque' }]),
    ...(use === 'effect' ? [{ who: 'all', label: 'tous' }] : []),
    ...(group.copies ?? []).filter((c) => c.name.trim()).map((c) => ({ who: c.id, label: c.name.trim() })),
    ...data.player.filter((e) => e.kind === 'slot' && e.group === group.id).map((e) => ({ who: e.id, label: `${e.name} (celui qui l’occupe)` })),
  ];
}

const plainText = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, "'").trim().toLowerCase();

/** Whom a text names, and how: the copies and slots of a group, « chacun », « celui qui a fait le test ». */
function whoWords(data: Holder, group: PlayerElement): [string, string][] {
  return [
    ...(group.copies ?? []).filter((c) => c.name.trim()).map((c): [string, string] => [plainText(c.name), c.id]),
    ...data.player.filter((e) => e.kind === 'slot' && e.group === group.id && e.name.trim()).map((e): [string, string] => [plainText(e.name), e.id]),
    ...['tous', 'toutes', 'chacun', 'chacune'].map((w): [string, string] => [w, 'all']),
    ...['qui agit', 'qui a agi', 'qui a fait le test', 'qui attaque', 'qui a attaqué'].map((w): [string, string] => [w, 'actor']),
    ['au choix', 'any'],
  ];
}

/** Who is written in brackets after an element: « (Mara) », « (poste de tir) ». */
export const whoNamed = (data: Holder, e: PlayerElement, written: string): string | undefined =>
  e.aim && whoWords(data, e.aim.group).find(([word]) => word === plainText(written))?.[1];

/** The last one a sentence names before an amount: « Mara perd 2 PV ». */
export function whoBefore(data: Holder, e: PlayerElement, sentence: string): string | undefined {
  if (!e.aim) return undefined;
  const text = plainText(sentence);
  let found: { at: number; who: string } | undefined;
  for (const [word, who] of whoWords(data, e.aim.group)) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const m of text.matchAll(new RegExp(`(?<![\\p{L}\\d])${escaped}(?![\\p{L}\\d])`, 'gu'))) if (!found || m.index >= found.at) found = { at: m.index, who };
  }
  return found?.who;
}

/** Every way a test may name an element: « Tir (Mara) », « Tir (poste de tir) »… */
export const testAims = (data: Holder): PlayerElement[] =>
  testable(data).flatMap((e) => (e.aim ? aimChoices(data, e.id, 'test').flatMap(({ who }) => findElement(data, aimAt(e.id, who)) ?? []) : [e]));

/** Name of an element; without the pack data, that of Creuxval's sheet; « ? » when it is unknown. */
export function elementName(id: string, data?: Holder): string {
  return (data ? findElement(data, id) : DEFAULTS.find((e) => e.id === id))?.name.trim() || '?';
}

/** Elements that may be named by a test or an attack. */
export const testable = (data: Holder): PlayerElement[] => elementChoices(data).filter((e) => e.test && e.kind !== 'check');

/** Value at the start of the game: ticked boxes, or free ones for a row that counts what is left. */
export function startValue(e: PlayerElement): number {
  if (e.kind === 'boxes') return e.counts === 'free' ? Math.max(0, e.boxes - e.start) : Math.min(e.boxes, e.start);
  return e.kind === 'check' ? Math.min(1, e.start) : e.start;
}

/** Highest value of an element; `valueOf` gives the value of the one it takes its maximum from. */
export function maxValue(e: PlayerElement, valueOf?: (id: string) => number | undefined): number | undefined {
  if (e.kind === 'boxes') return e.boxes;
  if (e.kind === 'check') return 1;
  if (e.kind === 'gauge' && e.maxOf) return valueOf?.(e.maxOf);
  return e.max ?? undefined;
}

/** Ticked boxes of a row for a value, and back. */
export const tickedBoxes = (e: PlayerElement, value: number): number => (e.counts === 'free' ? e.boxes - value : value);

/** What an element adds to 2d6: its value, or the tier its value reaches. */
export function testBonus(e: PlayerElement, value: number): number {
  if (!e.tiers.length) return value;
  const reached = e.tiers.filter((t) => value >= t.from).sort((a, b) => b.from - a.from)[0];
  return reached?.bonus ?? 0;
}

/** Bonuses an element may give in play, lowest first (from its start for one that grows): the columns of the balance page. */
export function possibleBonuses(e: PlayerElement): number[] {
  const start = startValue(e);
  const falls = e.kind === 'gauge' || (e.kind === 'boxes' && e.counts === 'free');
  const top = maxValue(e) ?? Math.max(start, 1) + 2;
  const values = Array.from({ length: Math.max(1, top - (falls ? 0 : start) + 1) }, (_, i) => (falls ? 0 : start) + i);
  return [...new Set(values.map((v) => testBonus(e, v)))].sort((a, b) => a - b);
}

/** What a fight wears down when the enemy does not say: the first gauge that means defeat at 0. */
export const lifeOf = (data: Holder): PlayerElement | undefined => data.player.find((e) => e.kind === 'gauge' && e.atZero === 'defeat');

/** What a fight wears down on a sheet where only the members of a group can be hurt: the first gauge of the copy that attacks. */
export const groupLife = (data: Holder): PlayerElement | undefined => {
  const gauge = elementChoices(data).find((e) => e.aim && e.kind === 'gauge');
  return gauge && findElement(data, aimAt(gauge.id, 'actor'));
};

/** A gauge whose excess hurts another one: gaining some is a cost (« coûte 1 de fatigue »). */
export const isBurden = (e: PlayerElement | undefined): boolean => e?.kind === 'gauge' && !!e.overflow;

/** How the texts write an element: singular, plural, then its other names. */
export function writtenForms(e: PlayerElement): string[] {
  const forms = e.words.split(',').map((w) => w.trim()).filter(Boolean);
  if (forms.length === 1) return [forms[0], forms[0]];
  if (forms.length) return forms;
  const lower = lowerFirst(e.name.trim());
  return [lower.replace(/s(?= |$)/, ''), lower];
}

/** The game's elements, then those a pack uses and the game does not declare, marked absent. */
export function mergePlayer(game: PlayerElement[], pack: PlayerElement[]): PlayerElement[] {
  const known = new Set(game.map((e) => e.id));
  return [...structuredClone(game), ...pack.filter((e) => !known.has(e.id)).map((e) => ({ ...structuredClone(e), absent: true }))];
}

/** What a pack says itself, without the copies of the game it holds. */
export function ownContent(pack: Pack): unknown {
  const { characterFlap: _flap, creationSheet: _creation, data, ...rest } = pack;
  const { player: _player, universe: _universe, ...own } = data;
  return [rest, own];
}

/** The elements of a pack brought up to date with the game's: those it uses and the game lacks are kept, marked absent. */
export const refreshPlayer = (game: PlayerElement[], pack: Pack): PlayerElement[] => mergePlayer(game, usedElements(pack.data.player, ownContent(pack)));

/** What a pack file keeps: the elements the pack uses, but those of Creuxval's sheet as they always were. */
export function savedPlayer(pack: Pack): PlayerElement[] {
  const plain = new Map(DEFAULTS.map((e) => [e.id, JSON.stringify(e)]));
  return usedElements(pack.data.player, ownContent(pack)).filter((e) => plain.get(e.id) !== JSON.stringify(e));
}

/** The elements a pack file names: those it keeps, and those of Creuxval's sheet. */
export function filePlayer(saved: Partial<PlayerElement>[] | undefined): PlayerElement[] {
  const own = (saved ?? []).map(completeElement);
  return [...own, ...defaultPlayer().filter((d) => !own.some((e) => e.id === d.id))];
}

/** Tests, conditions and fights that name a characteristic (up to version 6) point to its element. Changes the value in place. */
export function linkStats(value: unknown): void {
  if (Array.isArray(value)) value.forEach(linkStats);
  else if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if (typeof v.stat === 'string' && LEGACY_STATS[v.stat]) v.stat = LEGACY_STATS[v.stat];
    Object.values(v).forEach(linkStats);
  }
}

/** Elements of the list named by some content, as JSON: what a pack file keeps, to name them when its game is not open. */
export function usedElements(player: PlayerElement[], content: unknown): PlayerElement[] {
  const json = JSON.stringify(content);
  const used = new Set(player.filter((e) => countIn(json, e.id) || e.members?.some((m) => countIn(json, m.id))).map((e) => e.id));
  // An element comes with those its rules point to; a slot, with its group.
  for (const e of player) if (used.has(e.id) && e.group) used.add(e.group);
  for (const e of player) if (used.has(e.id)) for (const o of [e, ...(e.members ?? [])]) for (const id of [o.maxOf, o.overflow]) if (id) used.add(id);
  return player.filter((e) => used.has(e.id)).map(({ absent: _a, ...e }) => e);
}

const countIn = (json: string, id: string): number => [`"${id}"`, `"${id}#`, `#${id}"`].reduce((n, s) => n + json.split(s).length - 1, 0);

/** How many times some content points to an element, to a slot, or to a copy of a group. */
export const countUses = (content: unknown, id: string): number => countIn(JSON.stringify(content), id);

/** The element a flap component shows, if any. */
export function shownBy(b: Block): string | undefined {
  if (b.type === 'counter') return b.params.resource;
  if (b.type === 'gauge') return b.params.counter;
  if (b.type === 'track') return b.params.track;
  if (b.type === 'slot') return b.params.slot;
  if (b.type === 'groupSheet') return b.params.group;
  return b.type === 'checkbox' && b.params.ref?.kind === 'element' ? b.params.ref.id : undefined;
}

/** Ids of the elements a face shows. */
export const shownElements = (blocks: Block[]): Set<string> => new Set(blocks.flatMap((b) => shownBy(b) || []));

/** Whether the sheet shows an element: by itself, or in the Fiche de groupe of its group. */
export const isShown = (shown: ReadonlySet<string>, e: PlayerElement): boolean => shown.has(e.id) || (!!e.aim && shown.has(e.aim.group.id));

/** A list of flap components without those of elements that no longer exist, nor the titles left with nothing under them. */
export function withoutMissing(blocks: Block[], data: Holder): Block[] {
  const isMissing = (b: Block) => !!shownBy(b)?.startsWith(PLAYER_PREFIX) && !findElement(data, shownBy(b)!);
  const kept = blocks.filter((b) => !isMissing(b));
  if (kept.length === blocks.length) return blocks;
  return kept.filter((b, i) => b.type !== 'sectionTitle' || (i + 1 < kept.length && kept[i + 1].type !== 'sectionTitle') || blocks[blocks.indexOf(b) + 1] === kept[i + 1]);
}

/** First free name of a list: « Nouvelle jauge », « Nouvelle jauge 2 »… */
export function freeName(taken: { name: string }[], name: string): string {
  let out = name;
  for (let n = 2; taken.some((t) => t.name === out); n++) out = `${name} ${n}`;
  return out;
}

/**
 * A component or a skeleton written for Creuxval's sheet, made for the sheet
 * of this pack: its tests and its attack point to elements that exist, its
 * costs too. What has no equivalent is left out of the declarations. On a
 * sheet where nothing can be tested, a test points to nothing (« Test ? »):
 * the checks ask the author to choose.
 */
export function adaptToPlayer(blocks: Block[], holder: Holder): Block[] {
  // What the pack still uses of another sheet is not offered to a new component.
  const data: Holder = { player: holder.player.filter((e) => !e.absent) };
  const has = (id: string) => !!findElement(data, id);
  const stats = testable(data);
  const life = lifeOf(data) ?? elementChoices(data).find((e) => e.aim && e.kind === 'gauge');
  const burden = data.player.find(isBurden);
  const order = Object.values(LEGACY_STATS);
  const statOf = (id: string) => (has(id) ? id : !stats.length ? '' : stats[Math.max(0, order.indexOf(id)) % stats.length].id);
  const unit = (e: PlayerElement) => writtenForms(e)[1] ?? e.name;
  const say = (value: string): string => {
    let out = value;
    for (const [name, id] of Object.entries(LEGACY_STATS)) if (!has(id)) out = out.replace(`2d6 + ${name} `, stats.length ? `2d6 + ${elementName(statOf(id), data)} ` : '2d6 ');
    if (!has('game:pv') && life) out = out.replace(/([Pp]erds \d+) PV/g, `$1 ${unit(life)}`);
    if (!has('game:fatigue') && burden) out = out.replace(/(\+\d+) fatigue/g, `$1 ${unit(burden)}`);
    else if (!has('game:fatigue') && life) out = out.replace(/([Pp])rends \+(\d+) fatigue/g, `$1erds $2 ${unit(life)}`).replace(/\+(\d+) fatigue/g, `perds $1 ${unit(life)}`);
    return out;
  };
  const visit = (value: unknown): unknown => {
    if (typeof value === 'string') return say(value);
    if (Array.isArray(value)) return value.map(visit).filter((v) => v !== undefined);
    if (!value || typeof value !== 'object') return value;
    const v = value as Record<string, unknown>;
    const target = v.target as { kind?: string; id?: string } | undefined;
    if (v.verb && target?.kind === 'resource' && !has(target.id!)) {
      if (target.id === 'game:pv' && life) return visit({ ...v, target: { ...target, id: life.id } });
      if (target.id === 'game:fatigue' && burden) return visit({ ...v, target: { ...target, id: burden.id } });
      if (target.id === 'game:fatigue' && life) return visit({ ...v, verb: v.verb === 'gives' ? 'consumes' : 'gives', target: { ...target, id: life.id } });
      return undefined;
    }
    const out = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, visit(x)]));
    if (typeof v.stat === 'string') {
      if (k(v) && !stats.length) return null;
      out.stat = statOf(v.stat);
      const hurt = k(v) && !lifeOf(data) && groupLife(data);
      if (hurt) out.life = hurt.id;
    }
    return out;
  };
  // A declared fight without any element to attack with is no fight.
  const k = (v: Record<string, unknown>) => 'threshold' in v;
  return blocks.map((b) => visit(b) as Block);
}
