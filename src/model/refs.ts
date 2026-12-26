/**
 * Renvois written in texts: « §12 » and « jour 3 » become references to the
 * step and to the day (its En-tête de jour), so that they follow when steps
 * are renumbered or days change.
 *
 * - In rich text, they become inline components (Renvoi d'étape, Renvoi de
 *   jour).
 * - In plain texts that accept them (rappels, consignes, lignes de nuit,
 *   données…: fields marked `refs`), they are stored as tokens « {§:id} »
 *   and « {jour:id} », shown as their number.
 *
 * A written « §N » or « jour N » with no such step or day stays text; the
 * checks report it, and a reference whose target was removed.
 */
import { CATALOG, type Field } from './catalog';
import { DATA_SECTIONS } from './data';
import { apartSteps, creationNumbers, dayNumbers, stepNumbers } from './pack';
import { normalize, REF_TOKEN as TOKEN } from './richtext';
export { showRefs } from './richtext';
export { dayNumbers } from './pack';
import { dayWord, wordsOf } from './universe';
import type { Block, Inline, Pack, PackData, RichText } from './types';

const WRITTEN_STEP = /§\s?(\d+)/g;
/** « jour 3 », « jours 2 à 4 », « jours 2, 3 et 4 »; also « cycle 3 » where the universe calls a day so. */
function writtenDays(word: string): RegExp {
  const names = [...new Set(['jour', word])].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?<![\\p{L}\\p{N}_])((?:${names})s?\\s+)(\\d+(?:\\s*(?:,|à|et|-|–)\\s*\\d+)*)`, 'giu');
}

/** Numbers shown by the renvois: steps (§N) and day headers (jour N), by block id. */
export function refNumbers(pack: Pack): Map<string, number> {
  return new Map([...creationNumbers(pack), ...stepNumbers(pack), ...dayNumbers(pack)]);
}

/** What written renvois can point to: step and day by number. */
export interface RefIndex {
  steps: Map<number, string>;
  days: Map<number, string>;
  /** How a day is written in a text. */
  written: RegExp;
}

export function refIndex(pack: Pack): RefIndex {
  const steps = new Map<number, string>();
  // « §3 » written in a text is a step of the pack, not R3 of its return sheet or N3 of a replacement sheet.
  const apart = apartSteps(pack);
  for (const [id, n] of stepNumbers(pack)) if (!apart.has(id)) steps.set(n, id);
  const days = new Map<number, string>();
  for (const [id, n] of dayNumbers(pack)) if (!days.has(n)) days.set(n, id);
  return { steps, days, written: writtenDays(dayWord(wordsOf(pack.data))) };
}

// ---- Plain texts ----

/** Ids pointed to by the tokens of a plain text. */
export function tokenRefs(value: string): { kind: 'step' | 'day'; id: string }[] {
  return [...value.matchAll(TOKEN)].map((m) => ({ kind: m[1] === '§' ? 'step' : 'day', id: m[2] }));
}

/** Plain text with its written « §N » and « jour N » turned into tokens. Text already linked is kept. */
export function linkText(value: string, index: RefIndex): string {
  if (!/\d/.test(value)) return value;
  return value
    .replace(WRITTEN_STEP, (all, n: string) => {
      const id = index.steps.get(Number(n));
      return id ? `{§:${id}}` : all;
    })
    .replace(index.written, (_, head: string, list: string) => {
      return (
        head +
        list.replace(/\d+/g, (n) => {
          const id = index.days.get(Number(n));
          return id ? `{jour:${id}}` : n;
        })
      );
    });
}

// ---- Rich text ----

/** Splits a text run on its written renvois. */
function linkRun(run: Extract<Inline, { type: 'text' }>, index: RefIndex): Inline[] {
  const tokens = linkText(run.text, index);
  if (tokens === run.text) return [run];
  const out: Inline[] = [];
  let last = 0;
  for (const m of tokens.matchAll(TOKEN)) {
    if (m.index! > last) out.push({ ...run, text: tokens.slice(last, m.index) });
    out.push(m[1] === '§' ? { type: 'stepRef', ref: m[2] } : { type: 'dayRef', ref: m[2] });
    last = m.index! + m[0].length;
  }
  if (last < tokens.length) out.push({ ...run, text: tokens.slice(last) });
  return out;
}

export function linkRich(rt: RichText, index: RefIndex): RichText {
  if (!rt.some((i) => i.type === 'text' && /\d/.test(i.text))) return rt;
  const out = normalize(rt.flatMap((i) => (i.type === 'text' ? linkRun(i, index) : [i])));
  return out.length === rt.length && out.every((x, k) => x === rt[k]) ? rt : out;
}

// ---- Blocks and data ----

/** Values of an object with its rich texts and ref fields linked, following the field schema. Same object if nothing changed. */
function linkFields<T extends Record<string, unknown>>(values: T, fields: Field[], index: RefIndex): T {
  let out: T | undefined;
  const set = (key: string, v: unknown) => {
    if (v === values[key]) return;
    out ??= { ...values };
    (out as Record<string, unknown>)[key] = v;
  };
  for (const field of fields) {
    const v = values[field.key];
    if (field.kind === 'richtext' && Array.isArray(v)) set(field.key, linkRich(v as RichText, index));
    else if (field.kind === 'richlist' && Array.isArray(v)) {
      const next = (v as RichText[]).map((rt) => linkRich(rt, index));
      if (next.some((x, k) => x !== (v as RichText[])[k])) set(field.key, next);
    } else if (field.kind === 'text' && field.refs && typeof v === 'string') set(field.key, linkText(v, index));
    else if (field.kind === 'list' && Array.isArray(v)) {
      const next = (v as Record<string, unknown>[]).map((item) => linkFields(item, field.fields, index));
      if (next.some((x, k) => x !== (v as unknown[])[k])) set(field.key, next);
    }
  }
  return out ?? values;
}

/** A block with its written renvois linked (children included). Same block if nothing changed. */
export function linkBlock(block: Block, index: RefIndex): Block {
  const params = linkFields(block.params as Record<string, unknown>, CATALOG[block.type].fields, index);
  const children = block.children?.map((c) => linkBlock(c, index));
  const childrenChanged = children?.some((c, k) => c !== block.children![k]);
  if (params === block.params && !childrenChanged) return block;
  return { ...block, params, ...(children ? { children } : {}) } as Block;
}

export function linkData(data: PackData, index: RefIndex): PackData {
  let out: PackData | undefined;
  for (const section of DATA_SECTIONS) {
    const items = data[section.kind] as unknown as Record<string, unknown>[];
    const next = items.map((item) => linkFields(item, section.fields, index));
    if (next.some((x, k) => x !== items[k])) {
      out ??= { ...data };
      (out as unknown as Record<string, unknown>)[section.kind] = next;
    }
  }
  return out ?? data;
}

/** Fields of a block or data item reached by a path (« rows.2.effect »), for the in-place editor. */
export function fieldAt(fields: Field[], path: string): Field | undefined {
  let current: Field | undefined;
  let list = fields;
  for (const part of path.split('.')) {
    if (/^\d+$/.test(part)) continue;
    current = list.find((f) => f.key === part);
    if (!current) return undefined;
    list = current.kind === 'list' ? current.fields : [];
  }
  return current;
}

/**
 * The whole pack with its written renvois linked: done when a pack is
 * opened, so that older packs and texts typed before get real renvois.
 */
export function linkPack(pack: Pack): Pack {
  const index = refIndex(pack);
  const sheet = <S extends { faces: { id: string; blocks: Block[] }[] }>(s: S): S => ({
    ...s,
    faces: s.faces.map((f) => ({ ...f, blocks: f.blocks.map((b) => linkBlock(b, index)) })),
  });
  const rowFields = CATALOG.nightList.fields.find((f) => f.key === 'rows');
  return {
    ...pack,
    newRule: linkText(pack.newRule, index),
    nightRows: rowFields?.kind === 'list' ? pack.nightRows.map((r) => linkFields(r as unknown as Record<string, unknown>, rowFields.fields, index) as unknown as typeof r) : pack.nightRows,
    data: linkData(pack.data, index),
    sheets: pack.sheets.map(sheet),
    folder: sheet(pack.folder),
    questFlap: sheet(pack.questFlap),
    characterFlap: sheet(pack.characterFlap),
  };
}

/**
 * Renvois of a text that point nowhere: written ones with no such step or
 * day, and tokens whose target is gone. `calendarDays`: days that exist
 * without a day header (a hub's days without event, « Au réveil du jour 3 »).
 */
export function brokenRefs(value: string, index: RefIndex, numbers: Map<string, number>, calendarDays: ReadonlySet<number> = new Set()): string[] {
  const out: string[] = [];
  for (const m of value.matchAll(WRITTEN_STEP)) if (!index.steps.has(Number(m[1]))) out.push(`« §${m[1]} » ne renvoie à aucune étape du pack.`);
  for (const m of value.matchAll(index.written))
    for (const n of m[2].match(/\d+/g) ?? []) if (!index.days.has(Number(n)) && !calendarDays.has(Number(n))) out.push(`« jour ${n} » ne renvoie à aucun jour du pack (pas d'en-tête de jour ${n}).`);
  for (const ref of tokenRefs(value))
    if (!numbers.has(ref.id)) out.push(ref.kind === 'step' ? "Un renvoi d'étape vise une étape supprimée." : "Un renvoi de jour vise un en-tête de jour supprimé.");
  return out;
}

/** Every string of a value (params, data item), deep. */
export function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}
