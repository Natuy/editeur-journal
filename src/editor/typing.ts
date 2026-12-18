/**
 * French typography while typing (model/typography.ts), in the rich text
 * editors (an input rule) and in the plain fields (`typeset`). The author can
 * turn it off; the choice is kept by the browser.
 */
import { Extension, InputRule } from '@tiptap/core';
import { typeInPlainText, typingCorrection } from '../model/typography';

const KEY = 'editeur-journal/typographie';

let enabled = (() => {
  try {
    return globalThis.localStorage?.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
})();

export function autoTypography(): boolean {
  return enabled;
}

export function setAutoTypography(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // A comfort: nothing to report.
  }
}

/** Input rule of the rich text editors: corrects the text just before the caret after each keystroke. */
export const TypographyExtension = Extension.create({
  name: 'frenchTypography',
  addInputRules() {
    return [
      new InputRule({
        find: (text) => {
          if (!enabled) return null;
          const fix = typingCorrection(text);
          return fix ? { index: text.length - fix.length, text: text.slice(-fix.length), data: { insert: fix.insert } } : null;
        },
        handler: ({ state, range, match }) => {
          state.tr.insertText(String(match.data?.insert ?? ''), range.from, range.to);
        },
      }),
    ];
  },
});

/**
 * For the `onInput` of a plain field: corrects the value around the caret
 * after a keystroke (not after a paste or a deletion) and returns the value
 * to keep.
 */
export function typeset(e: Event): string {
  const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement;
  const input = e as InputEvent;
  if (!enabled || input.inputType !== 'insertText' || el.selectionStart == null || el.selectionStart !== el.selectionEnd) return el.value;
  const fixed = typeInPlainText(el.value, el.selectionStart);
  if (!fixed) return el.value;
  el.value = fixed.value;
  el.setSelectionRange(fixed.caret, fixed.caret);
  return fixed.value;
}
