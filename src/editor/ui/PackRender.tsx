/**
 * Every face of the pack, rendered at print scale. Hidden on screen, it is
 * what the overflow check measures (all faces, not only the visible ones)
 * and what the browser prints.
 */
import { useEffect, useRef } from 'preact/hooks';
import { FORMATS } from '../../config/formats';
import { measureFace, type OverflowResult } from '../../layout/overflow';
import { RenderContext } from '../../render/context';
import { Face } from '../../render/Face';
import { allSheets } from '../../model/pack';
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

export function PackRender() {
  const pack = useStore((s) => s.history.present);
  const formatId = useStore((s) => s.formatId);
  const ctx = useRenderContext();
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  useEffect(() => {
    const el = root.current!;
    const measure = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const format = FORMATS[getState().formatId];
        const results = new Map<string, OverflowResult>();
        el.querySelectorAll<HTMLElement>('.face').forEach((face) => results.set(face.dataset.faceId!, measureFace(face, format)));
        if (!sameResults(results, getState().overflow)) setState({ overflow: results });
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
  }, [pack, formatId, ctx]);

  return (
    <div class="pack-render" ref={root} aria-hidden="true">
      <RenderContext.Provider value={ctx}>
        {allSheets(pack).map((sheet) => sheet.faces.map((face, i) => <Face key={face.id} sheet={sheet} faceIndex={i} />))}
      </RenderContext.Provider>
    </div>
  );
}
