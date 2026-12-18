import type { Inline, Mark, RichText } from './types';

/** Plain text run. */
export function text(value: string, marks?: Mark[]): RichText {
  return value ? [marks?.length ? { type: 'text', text: value, marks } : { type: 'text', text: value }] : [];
}

export const bold = (value: string): Inline => ({ type: 'text', text: value, marks: ['bold'] });
export const keyword = (label: string): Inline => ({ type: 'keyword', label });
export const testTag = (stat: string, nd: number): Inline => ({ type: 'test', stat, nd });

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
export function toPlain(rt: RichText): string {
  return rt
    .map((i) => (i.type === 'text' ? i.text : i.type === 'keyword' ? i.label : `Test ${i.stat} ND ${i.nd}`))
    .join('');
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
