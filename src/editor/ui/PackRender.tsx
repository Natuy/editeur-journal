/**
 * Every face of the pack, rendered at print scale. Hidden on screen, it is
 * what the overflow check measures (all faces, not only the visible ones)
 * and what the browser prints.
 */
import { useEffect, useRef } from 'preact/hooks';
import { measureFace, type OverflowResult } from '../../layout/overflow';
import { RenderContext } from '../../render/context';
import { Face } from '../../render/Face';
import { allSheets, packFormat } from '../../model/pack';
import { getState, setState, useStore } from '../store';
import { useRenderContext } from './Canvas';

function sameResults(a: ReadonlyMap<string, OverflowResult>, b: ReadonlyMap<string, OverflowResult>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) {
    const w = b.get(k);
    if (!w || w.fits !== v.fits || Math.abs(w.usedMm - v.usedMm) > 0.05) return false;
  }
  return true;
}

function sameSizes(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (Math.abs((b.get(k) ?? -1) - v) > 0.05) return false;
  return true;
}

/** Height of each block of a face, margins included, mm. */
function measureBlocks(face: HTMLElement, availableMm: number, into: Map<string, number>): void {
  const box = face.querySelector<HTMLElement>('.face-content');
  const boxPx = box?.getBoundingClientRect().height ?? 0;
  if (!boxPx) return;
  const mmPerPx = availableMm / boxPx;
  face.querySelectorAll<HTMLElement>('[data-block-id]').forEach((el) => {
    const style = getComputedStyle(el);
    const px = el.getBoundingClientRect().height + (parseFloat(style.marginTop) || 0) + (parseFloat(style.marginBottom) || 0);
    into.set(el.dataset.blockId!, px * mmPerPx);
  });
}

export function PackRender() {
  const pack = useStore((s) => s.history.present);
  const format = useStore((s) => packFormat(s.history.present));
  const ctx = useRenderContext();
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  useEffect(() => {
    const el = root.current!;
    const measure = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const results = new Map<string, OverflowResult>();
        const sizes = new Map<string, number>();
        el.querySelectorAll<HTMLElement>('.face').forEach((face) => {
          const result = measureFace(face, format);
          results.set(face.dataset.faceId!, result);
          measureBlocks(face, result.availableMm, sizes);
        });
        if (!sameResults(results, getState().overflow)) setState({ overflow: results });
        if (!sameSizes(sizes, getState().blockSizes)) setState({ blockSizes: sizes });
      });
    };
    measure();
    const resize = new ResizeObserver(measure);
    el.querySelectorAll('.face-flow').forEach((f) => resize.observe(f));
    el.addEventListener('load', measure, true);
    document.fonts?.addEventListener?.('loadingdone', measure);
    document.fonts?.ready.then(measure);
    return () => {
      resize.disconnect();
      el.removeEventListener('load', measure, true);
      document.fonts?.removeEventListener?.('loadingdone', measure);
      cancelAnimationFrame(frame.current);
    };
  }, [pack, format, ctx]);

  return (
    <div class="pack-render" ref={root} aria-hidden="true">
      <RenderContext.Provider value={ctx}>
        {allSheets(pack).map((sheet) => (
          <div key={sheet.id} class="pack-render-sheet" data-creation={sheet === pack.creationSheet || undefined}>
            {sheet.faces.map((face, i) => (
              <Face key={face.id} sheet={sheet} faceIndex={i} />
            ))}
          </div>
        ))}
      </RenderContext.Provider>
    </div>
  );
}
