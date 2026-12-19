/**
 * Rich text editing with TipTap (ProseMirror), limited to one paragraph:
 * bold, italic and the inline components (Mot-clé, Balise de test, Badge
 * d'environnement, Badge de défaite, Symbole d'encart, Renvoi d'étape, Renvoi
 * d'écho).
 * The pack keeps its own rich text format (model/types.ts); this module
 * converts both ways, so the editor can change without touching pack files.
 *
 * « @ » and « / » open an autocompletion menu (suggest.ts).
 */
import { Editor, Node, mergeAttributes, type JSONContent } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import Italic from '@tiptap/extension-italic';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { refName } from '../model/data';
import { normalize, resolveInline, toPlain, type InlineContext } from '../model/richtext';
import type { DataRefKind, DefeatSymbol, Inline, Mark, RichText } from '../model/types';
import { SuggestExtension } from './suggest';
import { TypographyExtension } from './typing';

const SingleParagraph = Document.extend({ content: 'paragraph' });

/** Data and step numbers used to show inline components in the editor; set by the UI. */
let context: InlineContext | undefined;
export function setEditorContext(ctx: InlineContext): void {
  context = ctx;
}

/** An inline atom node shown with the same class and text as in the faces. */
function inlineNode(name: string, attrs: Record<string, unknown>, toInline: (a: Record<string, unknown>) => Exclude<Inline, { type: 'text' }>) {
  return Node.create({
    name,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    addAttributes: () => Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, { default: v }])),
    renderHTML: ({ node, HTMLAttributes }) => {
      const { cls, text, strong } = resolveInline(toInline(node.attrs), context);
      const attrs = mergeAttributes(HTMLAttributes, { class: cls });
      return strong ? ['span', attrs, ['b', text.slice(0, strong)], text.slice(strong)] : ['span', attrs, text];
    },
    renderText: ({ node }) => resolveInline(toInline(node.attrs), context).text,
  });
}

/** Data reference of a Mot-clé node; `refPack`: another pack of the campaign, whose short title is kept in `origin`. */
const refOf = (a: Record<string, unknown>) => {
  if (!a.refKind || !a.refId) return {};
  if (!a.refPack) return { ref: { kind: a.refKind as DataRefKind, id: String(a.refId) } };
  return { ref: { kind: a.refKind as DataRefKind, id: String(a.refId), pack: String(a.refPack) }, origin: String(a.origin ?? '') };
};

const echoOf = (a: Record<string, unknown>): Extract<Inline, { type: 'echoRef' }> => {
  const item: Extract<Inline, { type: 'echoRef' }> = {
    type: 'echoRef',
    subject: String(a.subject ?? ''),
    outcome: String(a.outcome ?? ''),
    pack: String(a.pack ?? ''),
  };
  if (a.ref) item.ref = String(a.ref);
  if (a.packId) item.packId = String(a.packId);
  return item;
};

const NODES = [
  inlineNode('keyword', { label: '', refKind: null, refId: null, refPack: null, origin: null }, (a) => ({ type: 'keyword', label: String(a.label), ...refOf(a) })),
  inlineNode('testTag', { stat: 'Force', nd: 8 }, (a) => ({ type: 'test', stat: String(a.stat), nd: Number(a.nd) })),
  inlineNode('envBadge', { ref: '' }, (a) => ({ type: 'env', ref: String(a.ref) })),
  inlineNode('defeatBadge', { symbol: '●' }, (a) => ({ type: 'defeat', symbol: a.symbol as DefeatSymbol })),
  inlineNode('boxSymbol', { symbol: '●' }, (a) => ({ type: 'symbol', symbol: a.symbol as DefeatSymbol })),
  inlineNode('stepRef', { ref: '' }, (a) => ({ type: 'stepRef', ref: String(a.ref) })),
  inlineNode('dayRef', { ref: '' }, (a) => ({ type: 'dayRef', ref: String(a.ref) })),
  inlineNode('echoRef', { subject: '', outcome: '', pack: '', ref: null, packId: null }, (a) => echoOf(a)),
];

/** Editor node for an inline component of the pack. */
export function inlineToNode(item: Exclude<Inline, { type: 'text' }>): JSONContent {
  switch (item.type) {
    case 'keyword':
      return {
        type: 'keyword',
        attrs: { label: item.label, refKind: item.ref?.kind ?? null, refId: item.ref?.id ?? null, refPack: item.ref?.pack ?? null, origin: item.origin ?? null },
      };
    case 'test':
      return { type: 'testTag', attrs: { stat: item.stat, nd: item.nd } };
    case 'env':
      return { type: 'envBadge', attrs: { ref: item.ref } };
    case 'defeat':
      return { type: 'defeatBadge', attrs: { symbol: item.symbol } };
    case 'symbol':
      return { type: 'boxSymbol', attrs: { symbol: item.symbol } };
    case 'stepRef':
      return { type: 'stepRef', attrs: { ref: item.ref } };
    case 'dayRef':
      return { type: 'dayRef', attrs: { ref: item.ref } };
    case 'echoRef':
      return { type: 'echoRef', attrs: { subject: item.subject, outcome: item.outcome, pack: item.pack, ref: item.ref ?? null, packId: item.packId ?? null } };
  }
}

export function toDoc(rt: RichText): JSONContent {
  const content: JSONContent[] = [];
  for (const item of rt) {
    if (item.type !== 'text') content.push(inlineToNode(item));
    else if (item.text) {
      content.push(
        item.marks?.length
          ? { type: 'text', text: item.text, marks: item.marks.map((m) => ({ type: m })) }
          : { type: 'text', text: item.text },
      );
    }
  }
  return { type: 'doc', content: [{ type: 'paragraph', content }] };
}

export function fromDoc(doc: JSONContent): RichText {
  const out: Inline[] = [];
  for (const node of doc.content?.[0]?.content ?? []) {
    const a = node.attrs ?? {};
    switch (node.type) {
      case 'text': {
        const marks = (node.marks ?? []).map((m) => m.type).filter((m): m is Mark => m === 'bold' || m === 'italic');
        out.push(marks.length ? { type: 'text', text: node.text ?? '', marks } : { type: 'text', text: node.text ?? '' });
        break;
      }
      case 'keyword': {
        // Keep the current name of a linked keyword as its fallback label.
        const item: Extract<Inline, { type: 'keyword' }> = { type: 'keyword', label: String(a.label ?? ''), ...refOf(a) };
        if (item.ref?.pack) {
          // Another pack: keep its current name and short title, when it is open.
          const pack = context?.campaign?.packs.get(item.ref.pack);
          const name = pack && refName(pack.data, item.ref);
          if (pack && name) Object.assign(item, { label: name, origin: pack.shortTitle });
        } else if (item.ref) item.label = resolveInline(item, context).text;
        out.push(item);
        break;
      }
      case 'testTag':
        out.push({ type: 'test', stat: String(a.stat ?? ''), nd: Number(a.nd ?? 0) });
        break;
      case 'envBadge':
        out.push({ type: 'env', ref: String(a.ref ?? '') });
        break;
      case 'defeatBadge':
        out.push({ type: 'defeat', symbol: a.symbol as DefeatSymbol });
        break;
      case 'boxSymbol':
        out.push({ type: 'symbol', symbol: a.symbol as DefeatSymbol });
        break;
      case 'stepRef':
        out.push({ type: 'stepRef', ref: String(a.ref ?? '') });
        break;
      case 'dayRef':
        out.push({ type: 'dayRef', ref: String(a.ref ?? '') });
        break;
      case 'echoRef': {
        // Keep the current subject of an echo of this pack as its fallback.
        const item = echoOf(a);
        if (item.packId) {
          const pack = context?.campaign?.packs.get(item.packId);
          const echo = pack?.data.echoes.find((e) => e.id === item.ref);
          if (pack && echo) Object.assign(item, { subject: echo.subject, pack: pack.title });
        } else if (item.ref) {
          const own = context?.data.echoes.find((e) => e.id === item.ref);
          if (own) item.subject = own.subject;
        }
        out.push(item);
        break;
      }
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
    extensions: [SingleParagraph, Paragraph, Text, Bold, Italic, ...NODES, SuggestExtension, TypographyExtension],
    content: toDoc(value),
    editorProps: { attributes: { class: 'rt-input', 'data-placeholder': placeholder, spellcheck: 'true', lang: 'fr' } },
    onUpdate: ({ editor }) => onChange(fromDoc(editor.getJSON())),
  });
}

/** Paragraph shown as an inline span: the editor sits inside a text of the face. */
const InlineParagraph = Paragraph.extend({
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes), 0],
});

/**
 * Editor mounted in a text of the face (in-place editing). `rich`: bold,
 * italic and inline components, with « @ » and « / »; otherwise plain text.
 */
export function createInlineEditor(
  element: HTMLElement,
  value: RichText | string,
  rich: boolean,
  onChange: (value: RichText | string) => void,
): Editor {
  const extensions = rich
    ? [SingleParagraph, InlineParagraph, Text, Bold, Italic, ...NODES, SuggestExtension, TypographyExtension]
    : [SingleParagraph, InlineParagraph, Text, TypographyExtension];
  const doc = typeof value === 'string' ? toDoc(value ? [{ type: 'text', text: value }] : []) : toDoc(value);
  return new Editor({
    element,
    extensions,
    content: doc,
    editorProps: { attributes: { class: 'inline-edit-input', spellcheck: 'true', lang: 'fr' } },
    onUpdate: ({ editor }) => {
      const rt = fromDoc(editor.getJSON());
      onChange(rich ? rt : toPlain(rt));
    },
  });
}

/** Replaces the content when the value changed from outside (undo, other field). */
export function syncEditor(editor: Editor, value: RichText): void {
  if (JSON.stringify(fromDoc(editor.getJSON())) !== JSON.stringify(normalize(value))) {
    editor.commands.setContent(toDoc(value), { emitUpdate: false });
  }
}

/** Turns the selected text into a free keyword, or inserts one with this label. */
export function insertKeyword(editor: Editor, label?: string): boolean {
  const { from, to, empty } = editor.state.selection;
  const text = label ?? (empty ? '' : editor.state.doc.textBetween(from, to));
  if (!text.trim()) return false;
  return editor.chain().focus().insertContentAt({ from, to }, inlineToNode({ type: 'keyword', label: text.trim() })).run();
}

export function insertTest(editor: Editor, stat: string, nd: number): boolean {
  return editor.chain().focus().insertContent(inlineToNode({ type: 'test', stat, nd })).run();
}

/** Starts the autocompletion by typing its trigger character. */
export function startSuggestion(editor: Editor, char: '@' | '/'): void {
  const { from } = editor.state.selection;
  const before = from > 1 ? editor.state.doc.textBetween(from - 1, from) : '';
  editor.chain().focus().insertContent(before && before !== ' ' ? ` ${char}` : char).run();
}
