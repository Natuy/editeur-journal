/**
 * Dragging a component onto a face, from the palette or from its place. The type travels in
 * the drag data and in this module (drag data cannot be read while
 * hovering, only on drop).
 */
import type { BlockType } from '../../model/types';

export const DRAG_MIME = 'application/x-editeur-composant';

let dragged: BlockType | undefined;
let draggedModel: string | undefined;
let draggedBlock: string | undefined;

/** `model`: id of a library model being dragged (its type is `type`). */
export function startDrag(e: DragEvent, type: BlockType, model?: string): void {
  dragged = type;
  draggedModel = model;
  e.dataTransfer?.setData(DRAG_MIME, type);
  e.dataTransfer?.setData('text/plain', type);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
}

/** A block already on a face is dragged to another place. */
export function startMove(e: DragEvent, type: BlockType, blockId: string): void {
  dragged = type;
  draggedBlock = blockId;
  e.dataTransfer?.clearData();
  e.dataTransfer?.setData(DRAG_MIME, type);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
}

/** Block being moved, if any. */
export function movedBlock(): string | undefined {
  return draggedBlock;
}

export function endDrag(): void {
  dragged = undefined;
  draggedModel = undefined;
  draggedBlock = undefined;
}

/** Library model being dragged, if any. */
export function draggedLibraryModel(): string | undefined {
  return draggedModel;
}

/** Type of the component being dragged, if the drag is one of ours. */
export function draggedType(e: DragEvent): BlockType | undefined {
  if (!e.dataTransfer?.types.includes(DRAG_MIME)) return undefined;
  return dragged ?? (e.dataTransfer.getData(DRAG_MIME) as BlockType) ?? undefined;
}
