/**
 * Keyboard shortcuts of the selected component: Suppr removes it, Ctrl+D
 * duplicates it, ↑ and ↓ select its neighbour, Alt+↑ and Alt+↓ move it.
 * They act only while the author is on the faces: never from a field, a
 * text edited on the face, a menu or a dialog.
 */
import { CATALOG } from '../model/catalog';
import { findBlock } from '../model/pack';
import { duplicateSelected, moveSelected, notify, removeSelected, selectNeighbour } from './actions';
import { getState, pack } from './store';

export type BlockCommand = 'remove' | 'duplicate' | 'moveUp' | 'moveDown' | 'previous' | 'next';

type Keys = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;

export function blockCommand(e: Keys): BlockCommand | undefined {
  const mod = e.ctrlKey || e.metaKey;
  if (e.shiftKey) return undefined;
  if (mod) return !e.altKey && e.key.toLowerCase() === 'd' ? 'duplicate' : undefined;
  if (e.key === 'ArrowUp') return e.altKey ? 'moveUp' : 'previous';
  if (e.key === 'ArrowDown') return e.altKey ? 'moveDown' : 'next';
  // Backspace: the « delete » key of a Mac keyboard.
  return !e.altKey && (e.key === 'Delete' || e.key === 'Backspace') ? 'remove' : undefined;
}

/** The focus is on the faces (nothing focused) or on the component's own buttons, not in a field. */
function onFaces(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el?.closest || el === document.body) return true;
  if (el.isContentEditable || el.closest('input, textarea, select')) return false;
  return !!el.closest('.faces, .panel-actions');
}

export function onBlockKey(e: KeyboardEvent): void {
  const { selectedBlockId, inlineEdit, online, page } = getState();
  if (!selectedBlockId || inlineEdit || online || page || document.querySelector('.menu-list')) return;
  const command = blockCommand(e);
  if (!command || !onFaces(e.target)) return;
  e.preventDefault();
  // A key held down must not empty the face.
  if (e.repeat && (command === 'remove' || command === 'duplicate')) return;
  if (command === 'remove') {
    const block = findBlock(pack(), selectedBlockId)?.block;
    removeSelected();
    if (block && !findBlock(pack(), block.id)) notify(`« ${CATALOG[block.type].label} » supprimé. Ctrl+Z pour annuler.`);
  } else if (command === 'duplicate') duplicateSelected();
  else if (command === 'moveUp') moveSelected(-1);
  else if (command === 'moveDown') moveSelected(1);
  else selectNeighbour(command === 'previous' ? -1 : 1);
  setTimeout(() => document.querySelector('.canvas [data-selected]')?.scrollIntoView({ block: 'nearest' }), 50);
}
