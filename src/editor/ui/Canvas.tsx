/** The faces of the current view, scaled to the zoom, with their overflow indicator. */
import { faceDirectory } from '../../model/hub';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { faceSizeMm, TEMPLATES, type Template } from '../../config/formats';
import { packFormat } from '../../model/pack';
import { useCompact } from '../compact';
import { fitZoom } from '../zoom';
import { stacksPages } from '../../layout/spread';
import { describe } from '../../layout/overflow';
import { allSheets, faceName, findBlock } from '../../model/pack';
import { refNumbers } from '../../model/refs';
import { packSheetOf, RenderContext, type RenderContextValue } from '../../render/context';
import { Face } from '../../render/Face';
import * as actions from '../actions';
import { campaignIndexOf, getState, pack as currentPack, useStore } from '../store';
import { InlineEditor } from './InlineEditor';
import { ChecksPage, MapPage, PlayPage } from './Pages';
import { PaletteBar } from './Palette';
import { LandmarkPage } from './LandmarkGraph';
import { TextPage } from './TextPage';
import { BalancePage } from './BalancePage';
import { UniversesPage } from './UniversesPage';
import { draggedLibraryModel, draggedType, endDrag, movedBlock, startMove } from './drag';
import { placeFromLibrary } from '../game';

/** Render context of the editor canvas: selection marker and in-place editing. */
function useCanvasContext(selectedId?: string): RenderContextValue {
  const base = useRenderContext(selectedId);
  const active = useStore((s) => s.inlineEdit);
  return useMemo(
    () => ({ ...base, edit: { active: active && { blockId: active.blockId, path: active.path }, Editor: InlineEditor } }),
    [base, active?.blockId, active?.path],
  );
}

export function useRenderContext(selectedId?: string): RenderContextValue {
  const pack = useStore((s) => s.history.present);
  const assets = useStore((s) => s.assets);
  const numbers = useMemo(() => refNumbers(pack), [pack]);
  const campaign = useStore((s) => campaignIndexOf(s));
  const sheet = useMemo(() => packSheetOf(pack, campaign), [pack, campaign]);
  const faces = useMemo(() => faceDirectory(pack, campaign), [pack, campaign]);
  return useMemo(
    () => ({
      numbers,
      data: pack.data,
      nightRows: pack.nightRows,
      pack: sheet,
      resolveAsset: (p: string) => assets.get(p),
      selectedId,
      campaign,
      markRefs: true,
      faces,
    }),
    [numbers, pack.data, pack.nightRows, sheet, assets, selectedId, campaign, faces],
  );
}

/** Width of an element's content box, px, kept up to date. */
export function useWidth(ref: { current: HTMLElement | null }): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const style = getComputedStyle(el);
      setWidth(el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  });
  return width;
}

/** Distance from a point to the nearest line box of an element, px. */
function distance(el: HTMLElement, x: number, y: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (const r of el.getClientRects()) {
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    best = Math.min(best, Math.hypot(dx, dy));
  }
  return best;
}

/** The text nearest to a point, if one is close enough (a line or so). */
function nearest(texts: HTMLElement[], x: number, y: number): HTMLElement | null {
  let found: HTMLElement | null = null;
  let best = 40;
  for (const t of texts) {
    const d = distance(t, x, y);
    if (d < best) [found, best] = [t, d];
  }
  return found;
}

// ---- Drop from the palette, or move of a block ----

let marked: HTMLElement | undefined;

/** Draws the drop indicator on an element (block or face); none clears it. */
function mark(el?: HTMLElement, where?: string): void {
  if (marked && marked !== el) delete marked.dataset.drop;
  marked = el;
  if (el && where) el.dataset.drop = where;
}

/** Where the dragged component would land, from the pointer position. */
function dropAt(e: DragEvent, faceId: string): actions.DropTarget | undefined {
  const type = draggedType(e);
  if (!type) return undefined;
  const chain: { id: string; after: boolean }[] = [];
  for (let el = (e.target as HTMLElement).closest<HTMLElement>('[data-block-id]'); el; el = el.parentElement?.closest<HTMLElement>('[data-block-id]') ?? null) {
    const r = el.getBoundingClientRect();
    chain.push({ id: el.dataset.blockId!, after: e.clientY > r.top + r.height / 2 });
  }
  return actions.dropTarget(type, faceId, chain, movedBlock());
}

function onDragOver(e: DragEvent, faceId: string): void {
  if (!draggedType(e)) return;
  const target = dropAt(e, faceId);
  const frame = e.currentTarget as HTMLElement;
  if (!target) {
    mark();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
    return;
  }
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = movedBlock() ? 'move' : 'copy';
  const el = target.blockId ? frame.querySelector<HTMLElement>(`[data-block-id="${target.blockId}"]`) : frame.querySelector<HTMLElement>('.face');
  mark(el ?? undefined, target.blockId ? target.where : 'into');
}

function onDrop(e: DragEvent, faceId: string): void {
  const type = draggedType(e);
  const target = dropAt(e, faceId);
  const model = draggedLibraryModel();
  const moved = movedBlock();
  mark();
  endDrag();
  if (!type || !target) return;
  e.preventDefault();
  if (moved) actions.moveBlockTo(moved, target.at);
  else if (model) placeFromLibrary(model, target.at);
  else actions.insertAt(type, target.at);
}

function onDragLeave(e: DragEvent): void {
  const frame = e.currentTarget as HTMLElement;
  if (!frame.contains(e.relatedTarget as Node | null)) mark();
}

/**
 * A block is draggable only from the press to the release, so that its texts
 * stay editable and selectable. It is the one a click would select.
 */
function onPress(e: PointerEvent): void {
  const target = e.target as HTMLElement;
  if (e.button !== 0 || e.pointerType === 'touch' || target.closest('.inline-edit')) return;
  const el = target.closest<HTMLElement>('[data-block-id]');
  if (!el) return;
  el.draggable = true;
  const release = () => {
    el.removeAttribute('draggable');
    for (const type of ['pointerup', 'dragend']) document.removeEventListener(type, release);
  };
  for (const type of ['pointerup', 'dragend']) document.addEventListener(type, release);
}

function onDragStart(e: DragEvent): void {
  const target = e.target as HTMLElement;
  // An image starts its own drag: it stands for its block. The pressed block carries the attribute.
  const el = (target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement)?.closest<HTMLElement>('[data-block-id][draggable]');
  const block = el && findBlock(currentPack(), el.dataset.blockId!)?.block;
  if (!block || getState().inlineEdit) return;
  startMove(e, block.type, block.id);
  e.dataTransfer?.setDragImage(el, 12, 12);
}

export function Canvas() {
  const pack = useStore((s) => s.history.present);
  const view = useStore((s) => s.view);
  const zoomSetting = useStore((s) => s.zoom);
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasWidth = useWidth(canvasRef);
  const overflow = useStore((s) => s.overflow);
  const activeFaceId = useStore((s) => s.activeFaceId);
  const selectedId = useStore((s) => s.selectedBlockId);
  const ctx = useCanvasContext(selectedId);
  const page = useStore((s) => s.page);
  const compact = useCompact();
  // On a small screen, the component stays in sight when it is placed or moved, or the faces enlarged.
  useEffect(() => {
    if (compact && selectedId) canvasRef.current?.querySelector('[data-selected]')?.scrollIntoView({ block: 'nearest' });
  }, [compact, selectedId, zoomSetting, pack]);
  if (page === 'map') return <MapPage />;
  if (page === 'landmarks') return <LandmarkPage />;
  if (page === 'checks') return <ChecksPage />;
  if (page === 'text') return <TextPage />;
  if (page === 'balance') return <BalancePage />;
  if (page === 'universes') return <UniversesPage />;
  if (page === 'play') return <PlayPage />;

  const sheet = view && allSheets(pack).find((s) => s.id === view.sheetId);
  if (!sheet || !view) {
    return (
      <div class="canvas-empty">
        <p>Choisis une face dans l'arborescence, ou ajoute une feuille.</p>
      </div>
    );
  }
  const faces = actions.viewFaces(sheet.template)[view.view] ?? [];
  const spread = faces.length > 1;
  const frameSize = (TEMPLATES[sheet.template] as Template).size;
  const stacked = compact && stacksPages(canvasWidth, faces.length);
  const zoom = zoomSetting === 'fit' ? fitZoom(canvasWidth, (stacked ? 1 : faces.length) * faceSizeMm(packFormat(pack), frameSize).widthMm) : zoomSetting;

  const onClick = (e: MouseEvent, faceId: string) => {
    if ((e.target as HTMLElement).closest('.inline-edit')) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-block-id]');
    if (target) actions.selectBlock(target.dataset.blockId);
    else actions.setActiveFace(faceId);
  };

  /** Double-click on a text of the face: edit it in place. */
  const onDblClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    let text = target.closest<HTMLElement>('[data-edit]');
    // Beside the text (end of a line, padding): the block's text nearest to the click.
    if (!text) {
      const owner = target.closest<HTMLElement>('[data-block-id]');
      const own = owner ? [...owner.querySelectorAll<HTMLElement>('[data-edit]')].filter((t) => t.closest('[data-block-id]') === owner) : [];
      text = nearest(own, e.clientX, e.clientY);
    }
    const block = text?.closest<HTMLElement>('[data-block-id]');
    if (!text || !block) return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    actions.startInlineEdit(block.dataset.blockId!, text.dataset.edit!, e.clientX, e.clientY);
  };

  return (
    <div class="canvas" ref={canvasRef} style={{ '--zoom': String(zoom) }} onDblClick={(e) => onDblClick(e as unknown as MouseEvent)}>
      <PaletteBar />
      <RenderContext.Provider value={ctx}>
        <div class={`faces${spread ? ' spread' : ''}${stacked ? ' faces--stacked' : ''}`}>
          {faces.map((faceIndex, i) => {
            const face = sheet.faces[faceIndex];
            const result = overflow.get(face.id);
            const bad = result?.fits === false;
            return (
              <div class={`face-slot${bad ? ' bad' : ''}${spread && face.id === activeFaceId ? ' active' : ''}`} key={face.id}>
                <output class={`indicator${bad ? ' bad' : ''}`} aria-live="polite">
                  {faceName(sheet, faceIndex)}
                  {result ? ` · ${describe(result)}` : ''}
                </output>
                <div class={`face-frame${frameSize ? ` face-frame--${frameSize}` : ''}`} onClick={(e) => onClick(e as unknown as MouseEvent, face.id)}
                  onPointerDown={(e) => onPress(e as unknown as PointerEvent)}
                  onDragStart={(e) => onDragStart(e as unknown as DragEvent)}
                  onDragEnd={() => {
                    mark();
                    endDrag();
                  }}
                  onDragOver={(e) => onDragOver(e as unknown as DragEvent, face.id)}
                  onDragLeave={(e) => onDragLeave(e as unknown as DragEvent)}
                  onDrop={(e) => onDrop(e as unknown as DragEvent, face.id)}
                >
                  <Face sheet={sheet} faceIndex={faceIndex} side={spread ? (i === 0 ? 'left' : 'right') : undefined} />
                </div>
              </div>
            );
          })}
        </div>
      </RenderContext.Provider>
    </div>
  );
}
