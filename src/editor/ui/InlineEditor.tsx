/**
 * In-place editing of a text on the face: the same editor as the panel's
 * fields, mounted in the text itself, so the author types into the page.
 * Each change updates the pack (the overflow check follows live); Escape,
 * Enter or a click elsewhere ends the edit.
 */
import { useEffect, useRef } from 'preact/hooks';
import { CATALOG } from '../../model/catalog';
import { findBlock } from '../../model/pack';
import { fieldAt, linkText, refIndex, refNumbers, showRefs } from '../../model/refs';
import { getPath, patchAt } from '../../model/paths';
import type { Block, RichText } from '../../model/types';
import * as actions from '../actions';
import { createInlineEditor } from '../richtext-editor';
import { getState, pack, subscribe } from '../store';

export function InlineEditor({ block, path, rich }: { block: Block; path: string; rich: boolean }) {
  const host = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const raw = getPath(block.params, path) as RichText | string | undefined;
    // A plain text with renvois: edited as shown (« §12 »), stored linked.
    const refs = !rich && fieldAt(CATALOG[block.type].fields, path)?.kind === 'text' && (fieldAt(CATALOG[block.type].fields, path) as { refs?: boolean }).refs;
    const initial = refs && typeof raw === 'string' ? showRefs(raw, refNumbers(pack())) : raw;
    const editor = createInlineEditor(host.current!, initial ?? (rich ? [] : ''), rich, (value) => {
      const current = findBlock(pack(), block.id)?.block;
      const stored = refs && typeof value === 'string' ? linkText(value, refIndex(pack())) : value;
      if (current) actions.updateBlock(block.id, patchAt(current.params, path, stored), `inline:${path}`);
    });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      actions.endInlineEdit();
    };
    const dom = editor.view.dom as HTMLElement;
    // Capture phase: before the editor's own keys. Enter in the « @ » menu picks an item.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.key === 'Enter' && !document.querySelector('.suggest'))) {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    };
    dom.addEventListener('keydown', onKey, true);
    editor.on('blur', () => setTimeout(() => !editor.isFocused && finish(), 0));
    // Undo or redo while editing: the pack changed under the editor, show the pack.
    const revision = getState().externalRevision;
    const unsubscribe = subscribe(() => {
      if (getState().externalRevision !== revision) finish();
    });
    // Caret where the author double-clicked. Focus right away (the focus
    // command waits for the next frame): keys typed meanwhile would be lost.
    const at = getState().inlineEdit;
    const pos = at && editor.view.posAtCoords({ left: at.x, top: at.y });
    editor.commands.setTextSelection(pos ? pos.pos : editor.state.doc.content.size);
    editor.view.focus();
    return () => {
      unsubscribe();
      dom.removeEventListener('keydown', onKey, true);
      editor.destroy();
    };
  }, []);

  return <span class="inline-edit" ref={host} />;
}
