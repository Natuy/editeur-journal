/**
 * Every text of a pack, in the order of the tree, for proofreading, search
 * and replace, and the typography pass. Texts are found through the field
 * schemas (catalogue, pack data), so a new component's texts are included
 * without touching this module.
 */
import { CATALOG, type Field } from './catalog';
import { sheetLabel } from './pack';
import { DATA_SECTIONS, type DataKind } from './data';
import { allSheets, creationNumbers, faceName, findBlock, stepNumbers, updateData, updatePack, updateParams } from './pack';
import { getPath, patchAt } from './paths';
import { normalize, REF_TOKEN, resolveInline, showRefs, type InlineContext } from './richtext';
import { fixTypography } from './typography';
import type { Block, Inline, Mark, Pack, RichText, Sheet } from './types';

export type TextValue = string | RichText;

/** Who holds a text: a block, the pack sheet, an item of the pack data, a common night row. */
export type TextOwner =
  | { kind: 'block'; id: string }
  | { kind: 'pack' }
  | { kind: 'data'; section: DataKind; id: string }
  | { kind: 'nightRow'; index: number };

export interface TextEntry {
  key: string;
  owner: TextOwner;
  /** Path of the value inside its owner: « text », « options.1.label ». */
  path: string;
  /** Group of the read view: « Jour 1 · Face 2 », « Données du pack ». */
  group: string;
  /** What the text is: « Étape §3 · Titre », « Choix · Option 2 · Texte ». */
  label: string;
  value: TextValue;
  /** Nesting of the block (0: on the face), for indenting the read view. */
  depth: number;
  /** For the texts of a face: where to open it. */
  sheetId?: string;
  faceIndex?: number;
  /** The rabat personnage is common to every pack: read here, not changed by « Tout remplacer ». */
  common?: boolean;
}

/** Texts of a set of values, following their fields. */
export function fieldTexts(values: Record<string, unknown>, fields: Field[], prefix: string, labelPrefix: string, out: { path: string; label: string; value: TextValue }[]): void {
  for (const field of fields) {
    if (field.when && !field.when(values)) continue;
    const v = values[field.key];
    const path = prefix + field.key;
    const label = labelPrefix + field.label;
    if (field.kind === 'text' && typeof v === 'string') out.push({ path, label, value: v });
    else if (field.kind === 'richtext' && Array.isArray(v)) out.push({ path, label, value: v as RichText });
    else if ((field.kind === 'richlist' || field.kind === 'textlist') && Array.isArray(v))
      v.forEach((item, i) => out.push({ path: `${path}.${i}`, label: `${labelPrefix}${field.itemLabel} ${i + 1}`, value: item as TextValue }));
    else if (field.kind === 'list' && Array.isArray(v))
      v.forEach((item, i) => fieldTexts(item as Record<string, unknown>, field.fields, `${path}.${i}.`, `${field.itemLabel} ${i + 1} · `, out));
  }
}

const isBlank = (v: TextValue) => (typeof v === 'string' ? !v.trim() : v.every((i) => i.type === 'text' && !i.text.trim()));

/** Every text of the pack that is not empty, in the order of the tree. */
export function collectTexts(pack: Pack): TextEntry[] {
  const out: TextEntry[] = [];
  const numbers = new Map([...creationNumbers(pack), ...stepNumbers(pack)]);
  const push = (e: Omit<TextEntry, 'key'>) => {
    if (!isBlank(e.value)) out.push({ ...e, key: `${ownerKey(e.owner)}|${e.path}` });
  };

  const packFields: [keyof Pack & string, string][] = [
    ['title', 'Titre'],
    ['synopsis', 'Synopsis'],
    ['newRule', 'Règle nouvelle'],
  ];
  for (const [key, label] of packFields) push({ owner: { kind: 'pack' }, path: key, group: 'Fiche du pack', label, value: pack[key] as string, depth: 0 });

  const visit = (sheet: Sheet, faceIndex: number, block: Block, depth: number) => {
    const def = CATALOG[block.type];
    const texts: { path: string; label: string; value: TextValue }[] = [];
    fieldTexts(block.params as Record<string, unknown>, def.fields, '', '', texts);
    const name = block.type === 'step' ? `${def.label} §${numbers.get(block.id) ?? '?'}` : def.label;
    const group = `${sheetLabel(pack, sheet)} · ${faceName(sheet, faceIndex)}`;
    for (const t of texts)
      push({
        owner: { kind: 'block', id: block.id },
        path: t.path,
        group,
        label: def.fields.length > 1 || t.path.includes('.') ? `${name} · ${t.label}` : name,
        value: t.value,
        depth,
        sheetId: sheet.id,
        faceIndex,
        common: sheet === pack.characterFlap || sheet === pack.creationSheet || undefined,
      });
    block.children?.forEach((c) => visit(sheet, faceIndex, c, depth + 1));
  };
  for (const sheet of allSheets(pack)) sheet.faces.forEach((face, fi) => face.blocks.forEach((b) => visit(sheet, fi, b, 0)));

  const rowFields = CATALOG.nightList.fields.find((f) => f.key === 'rows');
  if (rowFields?.kind === 'list')
    pack.nightRows.forEach((row, index) => {
      const texts: { path: string; label: string; value: TextValue }[] = [];
      fieldTexts(row as unknown as Record<string, unknown>, rowFields.fields, '', '', texts);
      for (const t of texts) push({ owner: { kind: 'nightRow', index }, path: t.path, group: 'Lignes de nuit communes', label: `Ligne ${index + 1} · ${t.label}`, value: t.value, depth: 0 });
    });

  for (const section of DATA_SECTIONS)
    for (const item of pack.data[section.kind] as unknown as ({ id: string } & Record<string, unknown>)[]) {
      const texts: { path: string; label: string; value: TextValue }[] = [];
      fieldTexts(item, section.fields, '', '', texts);
      for (const t of texts)
        push({ owner: { kind: 'data', section: section.kind, id: item.id }, path: t.path, group: `Données du pack · ${section.label}`, label: `${section.itemLabel} · ${t.label}`, value: t.value, depth: 0 });
    }
  return out;
}

function ownerKey(owner: TextOwner): string {
  switch (owner.kind) {
    case 'block':
      return `b:${owner.id}`;
    case 'pack':
      return 'pack';
    case 'data':
      return `d:${owner.section}:${owner.id}`;
    case 'nightRow':
      return `n:${owner.index}`;
  }
}

/** The pack with one text changed. */
export function setText(pack: Pack, entry: Pick<TextEntry, 'owner' | 'path'>, value: TextValue): Pack {
  const { owner, path } = entry;
  switch (owner.kind) {
    case 'block': {
      const block = findBlock(pack, owner.id)?.block;
      return block ? updateParams(pack, owner.id, patchAt(block.params, path, value)) : pack;
    }
    case 'pack':
      return updatePack(pack, { [path]: value } as Partial<Pack>);
    case 'nightRow':
      return updatePack(pack, {
        nightRows: pack.nightRows.map((row, i) => (i === owner.index ? ({ ...row, ...patchAt(row, path, value) } as typeof row) : row)),
      });
    case 'data': {
      const items = pack.data[owner.section] as unknown as ({ id: string } & Record<string, unknown>)[];
      const next = items.map((item) => (item.id === owner.id ? { ...item, ...patchAt(item, path, value) } : item));
      return updateData(pack, owner.section, next as never);
    }
  }
}

/** The current value of a text (undefined when its owner is gone). */
export function getText(pack: Pack, entry: Pick<TextEntry, 'owner' | 'path'>): TextValue | undefined {
  const { owner, path } = entry;
  switch (owner.kind) {
    case 'block': {
      const block = findBlock(pack, owner.id)?.block;
      return block ? (getPath(block.params, path) as TextValue) : undefined;
    }
    case 'pack':
      return pack[path as keyof Pack] as string;
    case 'nightRow':
      return pack.nightRows[owner.index] ? (getPath(pack.nightRows[owner.index], path) as TextValue) : undefined;
    case 'data': {
      const item = (pack.data[owner.section] as unknown as { id: string }[]).find((i) => i.id === owner.id);
      return item ? (getPath(item, path) as TextValue) : undefined;
    }
  }
}

// ---- Segments: the text as read, cut into what can be changed and what cannot ----

/**
 * A piece of a text as the reader sees it. `editable`: a run of text the
 * author typed; otherwise an inline component or a renvoi, whose text comes
 * from the data or the step numbers (`cls`: its class in the charter).
 */
export interface Segment {
  text: string;
  editable: boolean;
  marks?: Mark[];
  cls?: string;
  /** What stands in the stored value: the renvoi token of a plain text, the inline component of a rich text. */
  raw?: string;
  item?: Inline;
}

export function segmentsOf(value: TextValue, ctx?: InlineContext): Segment[] {
  if (typeof value !== 'string')
    return value.map((item) =>
      item.type === 'text'
        ? { text: item.text, editable: true, marks: item.marks }
        : { ...resolveInline(item, ctx), editable: false, item },
    );
  const out: Segment[] = [];
  let last = 0;
  for (const m of value.matchAll(REF_TOKEN)) {
    if (m.index! > last) out.push({ text: value.slice(last, m.index), editable: true });
    out.push({ text: showRefs(m[0], ctx?.numbers ?? new Map()), editable: false, raw: m[0], cls: 'step-ref' });
    last = m.index! + m[0].length;
  }
  if (last < value.length) out.push({ text: value.slice(last), editable: true });
  return out;
}

/** Back from segments to the stored value, of the same kind as `like`. */
export function fromSegments(segments: Segment[], like: TextValue): TextValue {
  if (typeof like === 'string') return segments.map((s) => (s.editable ? s.text : (s.raw ?? s.text))).join('');
  return normalize(segments.map((s): Inline => (s.editable ? (s.marks?.length ? { type: 'text', text: s.text, marks: s.marks } : { type: 'text', text: s.text }) : s.item!)));
}

// ---- Search ----

export interface SearchOptions {
  query: string;
  matchCase: boolean;
  matchAccents: boolean;
  wholeWord: boolean;
}

export interface Match {
  segment: number;
  start: number;
  end: number;
  /** In a run the author typed: can be replaced here. */
  editable: boolean;
}

/**
 * One character folded for comparison, always one character long so that
 * positions in the folded text are positions in the text. Spaces and
 * apostrophes of every kind compare equal.
 */
function foldChar(c: string, opts: SearchOptions): string {
  if (c === '\u00a0' || c === '\u202f') return ' ';
  if (c === '’') return "'";
  let out = c;
  if (!opts.matchAccents) out = out.normalize('NFD')[0];
  if (!opts.matchCase) out = out.toLowerCase()[0] ?? out;
  return out;
}

const fold = (s: string, opts: SearchOptions) => Array.from(s, (c) => (c.length === 1 ? foldChar(c, opts) : c)).join('');

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Matches of the query in each segment of a text. A match never spans two segments. */
export function findMatches(segments: Segment[], opts: SearchOptions): Match[] {
  const q = fold(opts.query, opts);
  if (!q.trim()) return [];
  const out: Match[] = [];
  segments.forEach((seg, i) => {
    const hay = fold(seg.text, opts);
    for (let at = hay.indexOf(q); at >= 0; at = hay.indexOf(q, at + Math.max(1, q.length))) {
      const end = at + q.length;
      if (opts.wholeWord && (isWordChar(seg.text[at - 1]) || isWordChar(seg.text[end]))) continue;
      out.push({ segment: i, start: at, end, editable: seg.editable });
    }
  });
  return out;
}

/** The segments with the editable matches kept by `keep` replaced. */
export function replaceMatches(segments: Segment[], matches: Match[], replacement: string, keep: (m: Match, index: number) => boolean = () => true): Segment[] {
  const bySegment = new Map<number, Match[]>();
  matches.forEach((m, index) => {
    if (m.editable && keep(m, index)) bySegment.set(m.segment, [...(bySegment.get(m.segment) ?? []), m]);
  });
  return segments.map((seg, i) => {
    const ms = bySegment.get(i);
    if (!ms) return seg;
    let text = seg.text;
    for (const m of [...ms].sort((a, b) => b.start - a.start)) text = text.slice(0, m.start) + replacement + text.slice(m.end);
    return { ...seg, text };
  });
}

// ---- Typography ----

/** A text with French typography applied to its runs, each corrected with its neighbours as context. */
export function fixTextTypography(value: TextValue): TextValue {
  const segs = segmentsOf(value);
  const edge = (s: Segment | undefined, end: 'first' | 'last') => (!s ? '' : !s.editable ? 'x' : end === 'first' ? s.text.slice(0, 1) : s.text.slice(-1));
  const next = segs.map((s, i) => (s.editable ? { ...s, text: fixTypography(s.text, edge(segs[i - 1], 'last'), edge(segs[i + 1], 'first')) } : s));
  if (next.every((s, i) => s.text === segs[i].text)) return value;
  return fromSegments(next, value);
}

/** Texts the typography pass would change, with their corrected value. Leaves out the common rabat personnage. */
export function typographyChanges(pack: Pack): { entry: TextEntry; value: TextValue }[] {
  return collectTexts(pack)
    .filter((e) => !e.common)
    .map((entry) => ({ entry, value: fixTextTypography(entry.value) }))
    .filter((c) => c.value !== c.entry.value);
}
