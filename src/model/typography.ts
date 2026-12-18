/**
 * French typography, applied to the author's texts so they never have to
 * type it: non-breaking spaces before « ; : ! ? » and inside guillemets,
 * guillemets for straight double quotes, an ellipsis for three dots.
 *
 * The non-breaking space is U+00A0, as wide as an ordinary space: a text
 * corrected here looks exactly like the prototype, only its line breaks
 * change (no « : » or « » » alone at the start of a line).
 *
 * Apostrophes are left as typed: the prototype uses the straight one.
 */

export const NBSP = '\u00a0';

/** Spaces that may stand before a punctuation mark: ordinary, narrow no-break. */
const SPACE = '[ \\u202f]';
/** Characters after which no space is added before « ; ! ? ». */
const NO_SPACE_AFTER = "\\s\\u00a0\\u202f!?;:«(\\[{'’\\-";

/** Text typed so far ends like this: replace the match with `replace`. */
interface TypingRule {
  find: RegExp;
  replace: (m: RegExpExecArray) => string;
}

/**
 * Rules applied while typing, on the text just before the caret. The first
 * that matches wins. Shared by the rich text editors and the plain fields.
 */
export const TYPING_RULES: TypingRule[] = [
  { find: /\.\.\.$/, replace: () => '…' },
  // Straight double quote: opening at the start or after a space or an opening mark, closing otherwise.
  { find: /(?<=^|[\s\u00a0\u202f(\[—–-])"$/, replace: () => `«${NBSP}` },
  { find: /[ \u202f]?"$/, replace: () => `${NBSP}»` },
  { find: new RegExp(`${SPACE}([;:!?»])$`), replace: (m) => NBSP + m[1] },
  { find: new RegExp(`([^${NO_SPACE_AFTER}])([;!?»])$`), replace: (m) => m[1] + NBSP + m[2] },
  { find: /«[ \u202f]$/, replace: () => `«${NBSP}` },
  { find: /«([^\s\u00a0\u202f])$/, replace: (m) => `«${NBSP}${m[1]}` },
];

/** The correction to make after typing: how many characters before the caret to replace, and by what. */
export function typingCorrection(before: string): { length: number; insert: string } | undefined {
  for (const rule of TYPING_RULES) {
    const m = rule.find.exec(before);
    if (m) {
      const insert = rule.replace(m);
      if (insert !== m[0]) return { length: m[0].length, insert };
    }
  }
  return undefined;
}

/** A plain field after one keystroke: corrected value and caret, or undefined when nothing changes. */
export function typeInPlainText(value: string, caret: number): { value: string; caret: number } | undefined {
  const fix = typingCorrection(value.slice(0, caret));
  if (!fix) return undefined;
  const start = caret - fix.length;
  return { value: value.slice(0, start) + fix.insert + value.slice(caret), caret: start + fix.insert.length };
}

/**
 * A whole text corrected. `before` and `after`: the characters around it
 * (the end of the previous run, the start of the next one, or « x » for an
 * inline component), so a run cut by a component is corrected as if whole.
 */
export function fixTypography(value: string, before = '', after = ''): string {
  if (!value) return value;
  // A quote or a dot in the context would be rewritten itself: a letter stands for it.
  const ctx = (c: string) => (c && /[".]/.test(c) ? 'x' : c.slice(0, 1));
  before = ctx(before);
  after = ctx(after);
  let s = before + value + after;
  s = s.replace(/\.\.\./g, '…');
  // Straight double quotes: opening or closing by what precedes them.
  s = s.replace(/"/g, (_q, offset: number, all: string) => {
    const prev = offset > 0 ? all[offset - 1] : '';
    return !prev || /[\s\u00a0\u202f(\[—–«-]/.test(prev) ? '\u0001' : '\u0002';
  });
  s = s.replace(/\u0001[ \u202f\u00a0]*/g, `«${NBSP}`).replace(/[ \u202f\u00a0]*\u0002/g, `${NBSP}»`);
  s = s.replace(new RegExp(`${SPACE}+([;:!?»])`, 'g'), (_m, p: string) => NBSP + p);
  s = s.replace(new RegExp(`([^${NO_SPACE_AFTER}])(?=[;!?»])`, 'g'), (_m, c: string) => c + NBSP);
  s = s.replace(/«[ \u202f]+/g, `«${NBSP}`).replace(/«(?=[^\s\u00a0\u202f])/g, `«${NBSP}`);
  // Drop the context characters. Rules only insert before a mark or after « « »,
  // so the context stays first and last; a space of the context itself is
  // corrected with its own run.
  return s.slice(before.length, after ? s.length - after.length : undefined);
}
