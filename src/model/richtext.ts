import { resolveCrossEcho, resolveCrossKeyword, type CampaignIndex } from './campaign';
import { refName } from './data';
import { elementName, LEGACY_STATS } from './player';
import type { DataRef, DefeatSymbol, Inline, Mark, PackData, RichText } from './types';
import { wordsOf } from './universe';

/** Plain text run. */
export function text(value: string, marks?: Mark[]): RichText {
  return value ? [marks?.length ? { type: 'text', text: value, marks } : { type: 'text', text: value }] : [];
}

export const bold = (value: string): Inline => ({ type: 'text', text: value, marks: ['bold'] });
export const keyword = (label: string, ref?: DataRef): Inline => (ref ? { type: 'keyword', label, ref } : { type: 'keyword', label });
/** Mot-clé pointing to an element of another pack of the campaign. */
export const crossKeyword = (label: string, ref: DataRef & { pack: string }, origin: string): Inline => ({ type: 'keyword', label, ref, origin });
/** Balise de test on a player element; the characteristics of Creuxval may be given by name. */
export const testTag = (stat: string, nd: number): Inline => ({ type: 'test', stat: LEGACY_STATS[stat] ?? stat, nd });
export const envBadge = (ref: string): Inline => ({ type: 'env', ref });
export const defeatBadge = (symbol: DefeatSymbol): Inline => ({ type: 'defeat', symbol });
export const boxSymbol = (symbol: DefeatSymbol): Inline => ({ type: 'symbol', symbol });
export const stepRef = (ref: string): Inline => ({ type: 'stepRef', ref });
export const dayRef = (ref: string): Inline => ({ type: 'dayRef', ref });
/** Renvoi d'écho to an echo of this pack (`ref`) or of a published pack (`pack`). */
export const echoRef = (subject: string, outcome: string, pack = '', ref?: string): Inline =>
  ref ? { type: 'echoRef', subject, outcome, pack, ref } : { type: 'echoRef', subject, outcome, pack };
/** Renvoi d'écho to an echo of another pack of the campaign (`packId`, `ref`); `pack` is its title. */
export const crossEchoRef = (subject: string, outcome: string, pack: string, packId: string, ref: string): Inline =>
  ({ type: 'echoRef', subject, outcome, pack, ref, packId });

/** Renvoi in a plain text: « {§:id} » (step) or « {jour:id} » (day header). See refs.ts. */
export const REF_TOKEN = /\{(§|jour):([^{}]+)\}/g;

/** Plain text as shown: renvoi tokens replaced by their number (« ? » when the target is gone). */
export function showRefs(value: string, numbers: Map<string, number>): string {
  if (!value.includes('{')) return value;
  return value.replace(REF_TOKEN, (_, kind: string, id: string) => {
    const n = numbers.get(id);
    return kind === '§' ? `§${n ?? '?'}` : String(n ?? '?');
  });
}

/** What inline components need to show their text: the pack data and the step numbers. */
export interface InlineContext {
  data: PackData;
  /** Step numbers and day numbers (Renvoi de jour), by block id. */
  numbers: Map<string, number>;
  /** Title of the pack, for a Renvoi d'écho to one of its own echoes. */
  packTitle?: string;
  /** The other packs of the campaign, for references to them; undefined: the pack is opened alone. */
  campaign?: CampaignIndex;
}

/**
 * CSS class of each inline component (the charter), and the text it shows.
 * `strong`: length of the leading part of `text` shown in bold.
 * `missing`: a reference to another pack that is absent, or that no longer
 * declares the target (the editor marks it; the text stays printable).
 */
export function resolveInline(
  item: Exclude<Inline, { type: 'text' }>,
  ctx?: InlineContext,
): { cls: string; text: string; strong?: number; missing?: 'pack' | 'target' } {
  switch (item.type) {
    case 'keyword': {
      if (item.ref?.pack) {
        // « Contact au port (Salicorne) »: as a Renvoi d'écho, name in bold then the pack's short title.
        const r = resolveCrossKeyword(item, ctx?.campaign);
        const missing = r.status === 'missingPack' ? 'pack' : r.status === 'missingTarget' ? 'target' : undefined;
        return { cls: 'cross-ref', text: r.origin ? `${r.name} (${r.origin})` : r.name, strong: r.name.length, ...(missing ? { missing } : {}) };
      }
      return { cls: 'keyword', text: (item.ref && ctx && refName(ctx.data, item.ref)) || item.label };
    }
    case 'test': {
      const words = wordsOf(ctx?.data);
      return { cls: 'test-tag', text: `${words.test} ${elementName(item.stat, ctx?.data)} ${words.threshold} ${item.nd}` };
    }
    case 'env': {
      const env = ctx?.data.environments.find((e) => e.id === item.ref);
      return { cls: 'env-badge', text: env ? [env.icon.trim(), env.name.trim()].filter(Boolean).join(' ') : '?' };
    }
    case 'defeat':
      return { cls: 'defeat-badge', text: `${wordsOf(ctx?.data).defeat} ${item.symbol}` };
    case 'symbol':
      return { cls: 'box-symbol', text: item.symbol };
    case 'stepRef':
      return { cls: 'step-ref', text: `§${ctx?.numbers.get(item.ref) ?? '?'}` };
    case 'dayRef':
      return { cls: 'day-ref', text: String(ctx?.numbers.get(item.ref) ?? '?') };
    case 'echoRef': {
      if (item.packId) {
        const r = resolveCrossEcho(item, ctx?.campaign);
        const head = `${r.name} : ${item.outcome}`;
        const missing = r.status === 'missingPack' ? 'pack' : r.status === 'missingTarget' ? 'target' : undefined;
        return { cls: 'echo-ref', text: r.origin ? `${head} (${r.origin})` : head, strong: head.length, ...(missing ? { missing } : {}) };
      }
      const own = item.ref ? ctx?.data.echoes.find((e) => e.id === item.ref) : undefined;
      const head = `${own?.subject ?? item.subject} : ${item.outcome}`;
      const pack = own ? (ctx?.packTitle ?? item.pack) : item.pack;
      return { cls: 'echo-ref', text: pack ? `${head} (${pack})` : head, strong: head.length };
    }
  }
}

/**
 * Builds rich text from strings and inline components:
 * rich('Coche ', keyword('Ami'), '.')
 */
export function rich(...parts: (string | Inline)[]): RichText {
  return normalize(parts.map((p) => (typeof p === 'string' ? { type: 'text', text: p } : p)));
}

export function isEmpty(rt: RichText | undefined): boolean {
  return !rt || rt.every((i) => i.type === 'text' && i.text === '');
}

/** Text as read, inline components included (for search, tests, tree labels). */
export function toPlain(rt: RichText, ctx?: InlineContext): string {
  return rt.map((i) => (i.type === 'text' ? i.text : resolveInline(i, ctx).text)).join('');
}

const sameMarks = (a?: Mark[], b?: Mark[]) => [...(a ?? [])].sort().join() === [...(b ?? [])].sort().join();

/** Merges adjacent text runs with the same marks and drops empty runs. */
export function normalize(rt: RichText): RichText {
  const out: Inline[] = [];
  for (const item of rt) {
    if (item.type === 'text') {
      if (!item.text) continue;
      const prev = out[out.length - 1];
      if (prev && prev.type === 'text' && sameMarks(prev.marks, item.marks)) {
        out[out.length - 1] = { ...prev, text: prev.text + item.text };
        continue;
      }
      const marks = item.marks?.length ? [...item.marks].sort() : undefined;
      out.push(marks ? { type: 'text', text: item.text, marks } : { type: 'text', text: item.text });
    } else {
      out.push(item);
    }
  }
  return out;
}
