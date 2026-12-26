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
import type { Block, Pack, PackData, PlayerElement, PlayerElementKind } from './types';

export const PLAYER_KIND_LABELS: Record<PlayerElementKind, string> = {
  value: 'Valeur',
  gauge: 'Jauge',
  boxes: 'Bloc de cases',
  check: 'Case',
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
  return { id: PLAYER_PREFIX + newId(), kind: 'value', name: '', ...structuredClone(BLANK), ...e };
}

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

export const findElement = (data: Holder, id: string): PlayerElement | undefined => data.player.find((e) => e.id === id);

/** Name of an element; without the pack data, that of Creuxval's sheet; « ? » when it is unknown. */
export function elementName(id: string, data?: Holder): string {
  return (data ? findElement(data, id) : DEFAULTS.find((e) => e.id === id))?.name.trim() || '?';
}

/** Elements that may be named by a test or an attack. */
export const testable = (data: Holder): PlayerElement[] => data.player.filter((e) => e.test && e.kind !== 'check');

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

/** A gauge whose excess hurts another one: gaining some is a cost (« coûte 1 de fatigue »). */
export const isBurden = (e: PlayerElement | undefined): boolean => e?.kind === 'gauge' && !!e.overflow;

/** How the texts write an element: singular, plural, then its other names. */
export function writtenForms(e: PlayerElement): string[] {
  const forms = e.words.split(',').map((w) => w.trim()).filter(Boolean);
  if (forms.length === 1) return [forms[0], forms[0]];
  if (forms.length) return forms;
  const lower = /^\p{Lu}{2}/u.test(e.name) ? e.name.trim() : e.name.trim().charAt(0).toLowerCase() + e.name.trim().slice(1);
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
  const { player: _player, ...own } = data;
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
  const used = new Set(player.filter((e) => json.includes(`"${e.id}"`)).map((e) => e.id));
  // An element comes with those its rules point to.
  for (const e of player) if (used.has(e.id)) for (const id of [e.maxOf, e.overflow]) if (id) used.add(id);
  return player.filter((e) => used.has(e.id)).map(({ absent: _a, ...e }) => e);
}

/** How many times some content points to an element. */
export function countUses(content: unknown, id: string): number {
  return JSON.stringify(content).split(`"${id}"`).length - 1;
}

/** The element a flap component shows, if any. */
export function shownBy(b: Block): string | undefined {
  if (b.type === 'counter') return b.params.resource;
  if (b.type === 'gauge') return b.params.counter;
  if (b.type === 'track') return b.params.track;
  return b.type === 'checkbox' && b.params.ref?.kind === 'element' ? b.params.ref.id : undefined;
}

/** Ids of the elements a face shows. */
export const shownElements = (blocks: Block[]): Set<string> => new Set(blocks.flatMap((b) => shownBy(b) || []));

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
 * costs too. What has no equivalent is left out of the declarations, and
 * the check « élément supprimé » leads to the tests that must be rewritten.
 */
export function adaptToPlayer(blocks: Block[], data: Holder): Block[] {
  const has = (id: string) => !!findElement(data, id);
  const stats = testable(data);
  const life = lifeOf(data);
  const burden = data.player.find(isBurden);
  const order = Object.values(LEGACY_STATS);
  const statOf = (id: string) => (has(id) || !stats.length ? id : stats[Math.max(0, order.indexOf(id)) % stats.length].id);
  const unit = (e: PlayerElement) => writtenForms(e)[1] ?? e.name;
  const say = (value: string): string => {
    let out = value;
    for (const [name, id] of Object.entries(LEGACY_STATS)) if (!has(id) && stats.length) out = out.replace(`2d6 + ${name} `, `2d6 + ${elementName(statOf(id), data)} `);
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
    }
    return out;
  };
  // A declared fight without any element to attack with is no fight.
  const k = (v: Record<string, unknown>) => 'threshold' in v;
  return blocks.map((b) => visit(b) as Block);
}
