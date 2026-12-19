/** Zoom of the faces in the editor. */

/** CSS pixels in a millimetre. */
const PX_PER_MM = 96 / 25.4;

/**
 * « Ajuster »: the zoom at which the faces of the view (one face, or an
 * open spread) fill the width available, between 25 % and 150 %, rounded
 * down to the percent so they never overflow.
 */
export function fitZoom(availablePx: number, facesWidthMm: number): number {
  if (availablePx <= 0 || facesWidthMm <= 0) return 0.75;
  const z = Math.floor(((availablePx - 4) / (facesWidthMm * PX_PER_MM)) * 100) / 100;
  return Math.min(1.5, Math.max(0.25, z));
}
