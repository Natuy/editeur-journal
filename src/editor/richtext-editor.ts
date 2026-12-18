/**
 * Rich text editing with TipTap (ProseMirror), limited to one paragraph:
 * bold, italic and the inline components of lot 1 (Mot-clé, Balise de test).
 * The pack keeps its own rich text format (model/types.ts); this module
 * converts both ways, so the editor can change without touching pack files.
 */
import { Editor, Node, mergeAttributes, type JSONContent } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import Italic from '@tiptap/extension-italic';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { normalize } from '../model/richtext';
import type { Inline, Mark, RichText } from '../model/types';

const SingleParagraph = Document.extend({ content: 'paragraph' });

const Keyword = Node.create({
  name: 'keyword',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ label: { default: '' } }),
  parseHTML: () => [{ tag: 'span.keyword', getAttrs: (el) => ({ label: (el as HTMLElement).textContent ?? '' }) }],
  renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: 'keyword' }), node.attrs.label],
  renderText: ({ node }) => node.attrs.label,
});

const TestTag = Node.create({
  name: 'testTag',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ stat: { default: 'Force' }, nd: { default: 8 } }),
  renderHTML: ({ node, HTMLAttributes }) => [
    'span',
    mergeAttributes(HTMLAttributes, { class: 'test-tag' }),
    `Test ${node.attrs.stat} ND ${node.attrs.nd}`,
  ],
  renderText: ({ node }) => `Test ${node.attrs.stat} ND ${node.attrs.nd}`,
});

export function toDoc(rt: RichText): JSONContent {
  const content: JSONContent[] = rt.map((item) => {
    switch (item.type) {
      case 'text':
        return item.marks?.length
          ? { type: 'text', text: item.text, marks: item.marks.map((m) => ({ type: m })) }
          : { type: 'text', text: item.text };
      case 'keyword':
        return { type: 'keyword', attrs: { label: item.label } };
      case 'test':
        return { type: 'testTag', attrs: { stat: item.stat, nd: item.nd } };
    }
  });
  return { type: 'doc', content: [{ type: 'paragraph', content: content.filter((c) => c.type !== 'text' || c.text) }] };
}

export function fromDoc(doc: JSONContent): RichText {
  const out: Inline[] = [];
  for (const node of doc.content?.[0]?.content ?? []) {
    if (node.type === 'text') {
      const marks = (node.marks ?? []).map((m) => m.type).filter((m): m is Mark => m === 'bold' || m === 'italic');
      out.push(marks.length ? { type: 'text', text: node.text ?? '', marks } : { type: 'text', text: node.text ?? '' });
    } else if (node.type === 'keyword') {
      out.push({ type: 'keyword', label: String(node.attrs?.label ?? '') });
    } else if (node.type === 'testTag') {
      out.push({ type: 'test', stat: String(node.attrs?.stat ?? ''), nd: Number(node.attrs?.nd ?? 0) });
    }
  }
  return normalize(out);
}

export function createRichTextEditor(
  element: HTMLElement,
  value: RichText,
  onChange: (value: RichText) => void,
  placeholder = '',
): Editor {
  return new Editor({
    element,
    extensions: [SingleParagraph, Paragraph, Text, Bold, Italic, Keyword, TestTag],
    content: toDoc(value),
    editorProps: { attributes: { class: 'rt-input', 'data-placeholder': placeholder, spellcheck: 'true', lang: 'fr' } },
    onUpdate: ({ editor }) => onChange(fromDoc(editor.getJSON())),
  });
}

/** Replaces the content when the value changed from outside (undo, other field). */
export function syncEditor(editor: Editor, value: RichText): void {
  if (JSON.stringify(fromDoc(editor.getJSON())) !== JSON.stringify(normalize(value))) {
    editor.commands.setContent(toDoc(value), { emitUpdate: false });
  }
}

/** Turns the selected text into a keyword, or inserts one with this label. */
export function insertKeyword(editor: Editor, label?: string): boolean {
  const { from, to, empty } = editor.state.selection;
  const text = label ?? (empty ? '' : editor.state.doc.textBetween(from, to));
  if (!text.trim()) return false;
  return editor.chain().focus().insertContentAt({ from, to }, { type: 'keyword', attrs: { label: text.trim() } }).run();
}

export function insertTest(editor: Editor, stat: string, nd: number): boolean {
  return editor.chain().focus().insertContent({ type: 'testTag', attrs: { stat, nd } }).run();
}
