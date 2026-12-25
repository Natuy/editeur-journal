/**
 * Autocompletion of inline components in rich text:
 *   « @ » proposes the pack data (repères, quêtes, étapes de quête,
 *         environnements, étapes du pack, échos of this pack and of published
 *         packs) and creates a repère on the fly;
 *   « / » proposes the inline components by type (Balise de test, badges,
 *         symboles, renvois d'étape) and the block components that can go
 *         after the edited block (or inside it, for a container).
 * The items come from a provider set by the UI (it reads the store); the
 * menu is plain DOM, positioned under the caret.
 */
import { Extension, type Editor, type JSONContent, type Range } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';

export interface SuggestItem {
  label: string;
  /** Grey detail on the right: kind of element. */
  detail: string;
  /** Node(s) to insert; a function runs when chosen (e.g. creates a repère first). */
  insert?: JSONContent | (() => JSONContent | undefined);
  /** Instead of inserting: removes the typed « /… » then runs this (places a block component). */
  action?: () => void;
}

export type SuggestProvider = (char: '@' | '/', query: string) => SuggestItem[];

let provider: SuggestProvider = () => [];
export function setSuggestProvider(p: SuggestProvider): void {
  provider = p;
}

/** Case- and accent-insensitive text for filtering. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Every word of the query appears in the text. */
export function matches(text: string, query: string): boolean {
  const t = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => t.includes(w));
}

/** Rank of a match: name starts with the query, then a word of it does, then anything else. */
export function rank(text: string, query: string): number {
  const t = fold(text);
  const q = fold(query).trim();
  if (!q) return 0;
  if (t.startsWith(q)) return 0;
  if (t.split(/[\s'’:(«]+/).some((w) => w.startsWith(q.split(/\s+/)[0]))) return 1;
  return 2;
}

/** Items matching the query, best first (stable within a rank). */
export function filterRank<T extends { label: string; detail: string }>(items: T[], query: string): T[] {
  return items
    .filter((i) => matches(`${i.label} ${i.detail}`, query))
    .map((item, index) => ({ item, index, r: rank(item.label, query) }))
    .sort((a, b) => a.r - b.r || a.index - b.index)
    .map((x) => x.item);
}

class Menu {
  el = document.createElement('div');
  items: SuggestItem[] = [];
  index = 0;
  command: (item: SuggestItem) => void = () => {};

  constructor() {
    this.el.className = 'suggest';
    this.el.setAttribute('role', 'listbox');
    this.el.addEventListener('mousedown', (e) => e.preventDefault());
    document.body.append(this.el);
  }

  update(items: SuggestItem[], rect: DOMRect | null | undefined, command: (item: SuggestItem) => void) {
    this.items = items;
    this.command = command;
    this.index = Math.min(this.index, Math.max(0, items.length - 1));
    this.draw();
    if (rect) this.place(rect);
  }

  /** Under the caret, or above it when the screen (less a phone's keyboard) has more room there; never past the right edge. */
  place(rect: DOMRect) {
    const screen = window.visualViewport;
    const top = screen?.offsetTop ?? 0;
    const bottom = top + (screen?.height ?? window.innerHeight);
    const { offsetWidth, offsetHeight } = this.el;
    const above = rect.bottom + 4 + offsetHeight > bottom && rect.top - top > bottom - rect.bottom;
    const left = Math.max(4, Math.min(rect.left, document.documentElement.clientWidth - offsetWidth - 4));
    this.el.style.left = `${left + window.scrollX}px`;
    this.el.style.top = `${(above ? Math.max(top, rect.top - offsetHeight - 4) : rect.bottom + 4) + window.scrollY}px`;
  }

  draw() {
    this.el.replaceChildren(
      ...(this.items.length
        ? this.items.map((item, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('role', 'option');
            b.setAttribute('aria-selected', String(i === this.index));
            const label = document.createElement('span');
            label.textContent = item.label;
            const detail = document.createElement('small');
            detail.textContent = item.detail;
            b.append(label, detail);
            b.addEventListener('click', () => this.command(item));
            return b;
          })
        : [Object.assign(document.createElement('p'), { textContent: 'Aucune proposition' })]),
    );
    (this.el.children[this.index] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' });
  }

  key(event: KeyboardEvent): boolean {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!this.items.length) return true;
      this.index = (this.index + (event.key === 'ArrowDown' ? 1 : -1) + this.items.length) % this.items.length;
      this.draw();
      return true;
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      const item = this.items[this.index];
      if (item) this.command(item);
      return !!item;
    }
    return false;
  }

  destroy() {
    this.el.remove();
  }
}

function suggestion(editor: Editor, char: '@' | '/') {
  return Suggestion<SuggestItem, SuggestItem>({
    editor,
    char,
    pluginKey: new PluginKey(`suggest-${char === '@' ? 'at' : 'slash'}`),
    allowSpaces: true,
    allowedPrefixes: [' ', '(', '\u00a0'],
    items: ({ query }) => provider(char, query).slice(0, 30),
    command: ({ editor: ed, range, props }: { editor: Editor; range: Range; props: SuggestItem }) => {
      if (props.action) {
        ed.chain().deleteRange(range).run();
        props.action();
        return;
      }
      const content = typeof props.insert === 'function' ? props.insert() : props.insert;
      if (content) ed.chain().focus().insertContentAt(range, content).run();
    },
    render: () => {
      let menu: Menu | undefined;
      return {
        onStart: (props) => {
          menu = new Menu();
          menu.update(props.items, props.clientRect?.(), props.command);
        },
        onUpdate: (props) => menu?.update(props.items, props.clientRect?.(), props.command),
        onKeyDown: ({ event }) => {
          if (event.key === 'Escape') {
            menu?.destroy();
            menu = undefined;
            return true;
          }
          return menu?.key(event) ?? false;
        },
        onExit: () => {
          menu?.destroy();
          menu = undefined;
        },
      };
    },
  });
}

export const SuggestExtension = Extension.create({
  name: 'inlineSuggest',
  addProseMirrorPlugins() {
    return [suggestion(this.editor, '@'), suggestion(this.editor, '/')];
  },
});
