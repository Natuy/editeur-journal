/**
 * Resolution check of raster illustrations: an Illustration spans the text
 * column, so its printed width is known from the configuration.
 */
import { MM_PER_INCH, PRINT } from '../config/formats';

/** Dots per inch of an image of this pixel width printed at this width. */
export function printDpi(pixelWidth: number, printedWidthMm: number): number {
  return printedWidthMm > 0 ? (pixelWidth * MM_PER_INCH) / printedWidthMm : 0;
}

export interface ResolutionCheck {
  dpi: number;
  ok: boolean;
  /** Pixel width needed to reach the minimum. */
  neededPx: number;
}

export function checkResolution(pixelWidth: number, printedWidthMm: number, minDpi = PRINT.minDpi): ResolutionCheck {
  const dpi = printDpi(pixelWidth, printedWidthMm);
  return { dpi, ok: dpi >= minDpi, neededPx: Math.ceil((minDpi * printedWidthMm) / MM_PER_INCH) };
}
