/**
 * Bibliothèque de modèles: enemies and encarts saved once and reused in any
 * pack. Kept in the game file (common to every pack, see game.ts).
 *
 * A model does not depend on the pack it came from: links to that pack's
 * data become plain text (a keyword keeps its name, a renvoi its number,
 * a track its label). When the model is placed in a pack, its keywords
 * whose name matches the pack data and its written renvois are linked again.
 */
import { refName, refTargets } from './data';
import { newId } from './ids';
import { linkBlock, refIndex } from './refs';
import { refNumbers } from './refs';
import { PLAYER_PREFIX } from './player';
import { resolveInline } from './richtext';
import type { Block, BlockType, ChoiceOption, DataRef, DefeatBox, EnemyCombat, Inline, Pack, PackData, RichText } from './types';

/** Components that can be kept in the library. */
export const LIBRARY_TYPES: BlockType[] = ['enemy', 'consequences', 'rulesBox'];

export type LibraryItem =
  | { id: string; kind: 'block'; name: string; block: Block }
  | { id: string; kind: 'defeat'; name: string; defeat: Omit<DefeatBox, 'id'> };

const INLINE = new Set(['text', 'keyword', 'test', 'env', 'defeat', 'symbol', 'stepRef', 'dayRef', 'echoRef']);
const isRich = (v: unknown): v is RichText =>
  Array.isArray(v) && v.length > 0 && v.every((i) => i && typeof i === 'object' && INLINE.has((i as Inline).type));

/** Maps every rich text of a value (deep), keeping the rest. */
function mapRich<T>(value: T, f: (rt: RichText) => RichText): T {
  if (isRich(value)) return f(value) as T;
  if (Array.isArray(value)) return value.map((v) => mapRich(v, f)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapRich(v, f)])) as T;
  return value;
}

/** Rich text with no link to a pack: names and numbers written out. */
function detachRich(rt: RichText, pack: Pack): RichText {
  const ctx = { data: pack.data, numbers: refNumbers(pack), packTitle: pack.title };
  return rt.map((i): Inline => {
    switch (i.type) {
      case 'keyword':
        return { type: 'keyword', label: (i.ref && refName(pack.data, i.ref)) || i.label };
      case 'stepRef':
      case 'dayRef':
      case 'env':
        return { type: 'text', text: resolveInline(i, ctx).text };
      case 'echoRef':
        return i.ref ? { type: 'echoRef', subject: resolveInline(i, ctx).text.split(' : ')[0], outcome: i.outcome, pack: pack.title } : i;
      default:
        return i;
    }
  });
}

/** A block as a model: no ids of the pack, no effects (they point to its data). */
export function detachBlock(block: Block, pack: Pack): Block {
  const params = mapRich(structuredClone(block.params), (rt) => detachRich(rt, pack)) as Record<string, unknown>;
  if (block.type === 'track' && params.track && !String(params.track).startsWith(PLAYER_PREFIX)) {
    const track = pack.data.tracks.find((t) => t.id === params.track);
    params.label = (params.label as string) || track?.name || '';
    if (track) Object.assign(params, { boxes: track.boxes, countdown: track.countdown });
    params.track = '';
  }
  if (block.type === 'counter' && params.resource && !String(params.resource).startsWith(PLAYER_PREFIX)) {
    params.label = (params.label as string) || pack.data.resources.find((r) => r.id === params.resource)?.name || '';
    params.resource = '';
  }
  if (block.type === 'checkbox' && params.ref && (params.ref as DataRef).kind !== 'element') {
    params.label = refName(pack.data, params.ref as never) || (params.label as string);
    params.ref = null;
  }
  if (block.type === 'enemy' && params.combat) {
    // The landmarks of the declared fight are kept by name, linked again when the model is placed.
    const c = params.combat as EnemyCombat;
    const name = (id: string) => pack.data.landmarks.find((l) => l.id === id)?.name ?? '';
    if (c.variant) c.variant.landmark = name(c.variant.landmark);
    if (c.preparation) c.preparation.landmark = name(c.preparation.landmark);
  }
  if (block.type === 'choice') for (const option of params.options as ChoiceOption[]) {
      delete option.effects;
      delete option.fights;
      delete option.dismissed;
    }
  const out = { id: block.id, type: block.type, params } as Block;
  if (block.children) out.children = block.children.map((c) => detachBlock(c, pack));
  return out;
}

export function detachDefeat(defeat: DefeatBox, pack: Pack): Omit<DefeatBox, 'id'> {
  return { symbol: defeat.symbol, title: defeat.title, text: defeat.text.map((rt) => detachRich(rt, pack)) };
}

/** Keywords of a model linked again to the pack data, by name. */
function relinkRich(rt: RichText, data: PackData): RichText {
  const byName = new Map(refTargets(data).map((t) => [t.name.trim().toLowerCase(), t.ref]));
  return rt.map((i) => {
    if (i.type !== 'keyword' || i.ref) return i;
    const ref = byName.get(i.label.trim().toLowerCase());
    return ref ? { ...i, ref } : i;
  });
}

/** The fight of an enemy model with its landmarks, kept by name, linked to this pack's; dropped when the pack has no such landmark. */
function relinkCombat<T>(params: T, type: BlockType, data: PackData): T {
  const c = (params as { combat?: EnemyCombat | null }).combat;
  if (type !== 'enemy' || !c) return params;
  const id = (name: string) => data.landmarks.find((l) => l.name.trim().toLowerCase() === name.trim().toLowerCase())?.id;
  const variant = c.variant && id(c.variant.landmark) ? { ...c.variant, landmark: id(c.variant.landmark)! } : null;
  const preparation = c.preparation && id(c.preparation.landmark) ? { ...c.preparation, landmark: id(c.preparation.landmark)! } : null;
  return { ...params, combat: { ...c, variant, preparation } };
}

function withNewIds(block: Block): Block {
  return { ...block, id: newId(), ...(block.children ? { children: block.children.map(withNewIds) } : {}) } as Block;
}

/** A new block from a model, for this pack: new ids, keywords and renvois linked. */
export function instantiate(item: Extract<LibraryItem, { kind: 'block' }>, pack: Pack): Block {
  const relink = (b: Block): Block =>
    ({
      ...b,
      params: relinkCombat(mapRich(b.params, (rt) => relinkRich(rt, pack.data)), b.type, pack.data),
      ...(b.children ? { children: b.children.map(relink) } : {}),
    }) as Block;
  return linkBlock(relink(withNewIds(structuredClone(item.block))), refIndex(pack));
}

export function instantiateDefeat(item: Extract<LibraryItem, { kind: 'defeat' }>, pack: Pack): DefeatBox {
  return { id: newId(), symbol: item.defeat.symbol, title: item.defeat.title, text: item.defeat.text.map((rt) => relinkRich(rt, pack.data)) };
}

export function blockItem(block: Block, name: string, pack: Pack): LibraryItem {
  return { id: newId(), kind: 'block', name, block: detachBlock(block, pack) };
}

export function defeatItem(defeat: DefeatBox, pack: Pack): LibraryItem {
  return { id: newId(), kind: 'defeat', name: `${defeat.symbol} ${defeat.title}`, defeat: detachDefeat(defeat, pack) };
}

/** Adds a model, replacing one of the same kind and name. */
export function addToLibrary(library: LibraryItem[], item: LibraryItem): LibraryItem[] {
  const same = (x: LibraryItem) =>
    x.kind === item.kind && x.name === item.name && (x.kind === 'defeat' || (item.kind === 'block' && x.block.type === item.block.type));
  const at = library.findIndex(same);
  return at < 0 ? [...library, item] : library.map((x, i) => (i === at ? { ...item, id: x.id } : x));
}
