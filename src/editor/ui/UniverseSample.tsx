/** Page témoin of the « Univers » panel: follows each change of word, colour, font, shape or logo. */
import { useMemo, useRef } from 'preact/hooks';
import { faceSizeMm, formatCssVars, FORMATS } from '../../config/formats';
import { faceDirectory } from '../../model/hub';
import { refNumbers } from '../../model/refs';
import { samplePage } from '../../model/sample';
import type { PackData } from '../../model/types';
import { packSheetOf, RenderContext } from '../../render/context';
import { Face } from '../../render/Face';
import { fitZoom } from '../zoom';
import { useWidth } from './Canvas';

/** The narrowest format: its text stays readable in the width of a panel. */
const FORMAT = FORMATS.A5;

export function UniverseSample({ data }: { data: PackData }) {
  const { universe, player } = data;
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const { page, cover, context } = useMemo(() => {
    const sample = samplePage(universe, player);
    const { pack } = sample;
    return {
      ...sample,
      context: { numbers: refNumbers(pack), data: pack.data, nightRows: pack.nightRows, pack: packSheetOf(pack), resolveAsset: () => undefined, faces: faceDirectory(pack) },
    };
  }, [universe, player]);
  const zoom = fitZoom(width, faceSizeMm(FORMAT).widthMm);
  return (
    <details class="data-section universe-sample" open>
      <summary>Page témoin</summary>
      <div class="universe-sample-pages" ref={box} style={{ ...formatCssVars(FORMAT), '--zoom': String(zoom) }}>
        <RenderContext.Provider value={context}>
          <div inert aria-hidden="true">
            <div class="face-frame universe-sample-page">
              <Face sheet={page} faceIndex={0} />
            </div>
            <div class="face-frame face-frame--folder" style={{ '--zoom': String(zoom / 2) }}>
              <Face sheet={cover} faceIndex={0} />
            </div>
          </div>
        </RenderContext.Provider>
      </div>
    </details>
  );
}
