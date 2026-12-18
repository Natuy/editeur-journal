/** The faces of the current view, scaled to the zoom, with their overflow indicator. */
import { useMemo } from 'preact/hooks';
import { TEMPLATES, type Template } from '../../config/formats';
import { describe } from '../../layout/overflow';
import { allSheets, faceName, stepNumbers } from '../../model/pack';
import { packSheetOf, RenderContext, type RenderContextValue } from '../../render/context';
import { Face } from '../../render/Face';
import * as actions from '../actions';
import { useStore } from '../store';
import { Palette } from './Palette';

export function useRenderContext(selectedId?: string): RenderContextValue {
  const pack = useStore((s) => s.history.present);
  const assets = useStore((s) => s.assets);
  const numbers = useMemo(() => stepNumbers(pack), [pack]);
  const sheet = useMemo(() => packSheetOf(pack), [pack]);
  return useMemo(
    () => ({ numbers, data: pack.data, nightRows: pack.nightRows, pack: sheet, resolveAsset: (p: string) => assets.get(p), selectedId }),
    [numbers, pack.data, pack.nightRows, sheet, assets, selectedId],
  );
}

export function Canvas() {
  const pack = useStore((s) => s.history.present);
  const view = useStore((s) => s.view);
  const zoom = useStore((s) => s.zoom);
  const overflow = useStore((s) => s.overflow);
  const activeFaceId = useStore((s) => s.activeFaceId);
  const selectedId = useStore((s) => s.selectedBlockId);
  const ctx = useRenderContext(selectedId);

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

  const onClick = (e: MouseEvent, faceId: string) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-block-id]');
    if (target) actions.selectBlock(target.dataset.blockId);
    else actions.setActiveFace(faceId);
  };

  return (
    <div class="canvas" style={{ '--zoom': String(zoom) }}>
      <Palette />
      <RenderContext.Provider value={ctx}>
        <div class={`faces${spread ? ' spread' : ''}`}>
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
                <div class={`face-frame${frameSize ? ` face-frame--${frameSize}` : ''}`} onClick={(e) => onClick(e as unknown as MouseEvent, face.id)}>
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
