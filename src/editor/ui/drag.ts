/**
 * Dragging a component from the palette onto a face. The type travels in
 * the drag data and in this module (drag data cannot be read while
 * hovering, only on drop).
 */
import type { BlockType } from '../../model/types';

export const DRAG_MIME = 'application/x-editeur-composant';

let dragged: BlockType | undefined;
let draggedModel: string | undefined;

/** `model`: id of a library model being dragged (its type is `type`). */
export function startDrag(e: DragEvent, type: BlockType, model?: string): void {
  dragged = type;
  draggedModel = model;
  e.dataTransfer?.setData(DRAG_MIME, type);
  e.dataTransfer?.setData('text/plain', type);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
}

export function endDrag(): void {
  dragged = undefined;
  draggedModel = undefined;
}

/** Library model being dragged, if any. */
export function draggedLibraryModel(): string | undefined {
  return draggedModel;
}

/** Type being dragged from the palette, if the drag came from it. */
export function draggedType(e: DragEvent): BlockType | undefined {
  if (!e.dataTransfer?.types.includes(DRAG_MIME)) return undefined;
  return dragged ?? (e.dataTransfer.getData(DRAG_MIME) as BlockType) ?? undefined;
}
