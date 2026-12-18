/**
 * Overflow detection: compares the height of a face's content with the height
 * of its content box, live.
 *
 * The result is computed as a ratio of two lengths measured in the same
 * coordinate space, then scaled by the content height known from the
 * configuration (mm). It is therefore independent of the on-screen zoom.
 */
import { contentHeightMm, type PageFormat } from '../config/formats';

export interface OverflowResult {
  fits: boolean;
  /** Height used by the content, mm. */
  usedMm: number;
  /** Height available to the content, mm (from the configuration). */
  availableMm: number;
  /** Positive when the content is taller than the box, mm. */
  overflowMm: number;
}

/** Below this, a difference is measurement noise (sub-pixel rounding), in px. */
export const TOLERANCE_PX = 0.5;

/** Pure computation, kept apart from the DOM for testing. */
export function computeOverflow(
  usedPx: number,
  availablePx: number,
  availableMm: number,
  tolerancePx = TOLERANCE_PX,
): OverflowResult {
  if (availablePx <= 0) {
    return { fits: false, usedMm: 0, availableMm, overflowMm: Number.POSITIVE_INFINITY };
  }
  const mmPerPx = availableMm / availablePx;
  const diffPx = usedPx - availablePx;
  const fits = diffPx <= tolerancePx;
  return {
    fits,
    usedMm: usedPx * mmPerPx,
    availableMm,
    overflowMm: fits ? 0 : diffPx * mmPerPx,
  };
}

/**
 * Bottom of the content's ink: border boxes and text, not the trailing
 * margins (a trailing margin is white space, it does not overflow).
 */
function contentBottom(flow: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(flow);
  let bottom = Number.NEGATIVE_INFINITY;
  for (const rect of range.getClientRects()) {
    if (rect.width === 0 && rect.height === 0) continue;
    bottom = Math.max(bottom, rect.bottom);
  }
  range.detach();
  return bottom;
}

/** Measures one face. Expects `.face-content > .face-flow` inside it. */
export function measureFace(face: HTMLElement, format: PageFormat): OverflowResult {
  const box = face.querySelector<HTMLElement>('.face-content');
  const flow = face.querySelector<HTMLElement>('.face-flow');
  if (!box || !flow) throw new Error('Face without .face-content > .face-flow');
  const boxRect = box.getBoundingClientRect();
  const bottom = contentBottom(flow);
  const usedPx = Number.isFinite(bottom) ? bottom - boxRect.top : 0;
  return computeOverflow(usedPx, boxRect.height, contentHeightMm(format));
}

const mmFormat = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Text of the indicator: « tient » or « dépasse de X mm ». */
export function describe(result: OverflowResult): string {
  if (result.fits) {
    return `tient · reste ${mmFormat.format(Math.max(0, result.availableMm - result.usedMm))} mm`;
  }
  // Round up so that a real overflow never reads « 0,0 mm ».
  return `dépasse de ${mmFormat.format(Math.max(0.1, Math.ceil(result.overflowMm * 10) / 10))} mm`;
}

/**
 * Re-measures the faces whenever their content or their size changes
 * (typing, format change, fonts or images loaded). Calls `onResult` per face.
 */
export function watchOverflow(
  faces: HTMLElement[],
  getFormat: () => PageFormat,
  onResult: (face: HTMLElement, result: OverflowResult) => void,
): { refresh: () => void; disconnect: () => void } {
  let scheduled = false;
  const refresh = () => {
    for (const face of faces) onResult(face, measureFace(face, getFormat()));
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      refresh();
    });
  };

  const resize = new ResizeObserver(schedule);
  const mutation = new MutationObserver(schedule);
  for (const face of faces) {
    resize.observe(face);
    face.querySelectorAll('.face-content, .face-flow').forEach((el) => resize.observe(el));
    mutation.observe(face, { subtree: true, childList: true, characterData: true });
    face.addEventListener('input', schedule);
    face.querySelectorAll('img').forEach((img) => img.addEventListener('load', schedule));
  }
  document.fonts?.addEventListener?.('loadingdone', schedule);
  document.fonts?.ready.then(schedule);
  schedule();

  return {
    refresh,
    disconnect: () => {
      resize.disconnect();
      mutation.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', schedule);
    },
  };
}
