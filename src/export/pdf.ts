/**
 * The single « pack → PDF » interface. The rest of the app only knows
 * `PdfExporter`; the implementation can change (browser print today, a
 * Chromium job in a GitHub Action or a printer-specific pipeline later)
 * without touching anything else.
 */
import { applyFormat, type PageFormat } from '../config/formats';
import type { Surface } from '../content/creuxval';

/** Lot 0 stand-in for the pack model of lot 1. */
export type PackForExport = Surface[];

export interface PdfExporter {
  /** Label shown to the author. */
  readonly label: string;
  exportPdf(pack: PackForExport, format: PageFormat): Promise<void>;
}

/**
 * First implementation: the browser's print dialog, with `@page` set to the
 * chosen format, one face per page. Prints the pack as rendered in the page.
 */
export class BrowserPrintExporter implements PdfExporter {
  readonly label = 'Imprimer / PDF (navigateur)';

  async exportPdf(_pack: PackForExport, format: PageFormat): Promise<void> {
    applyFormat(format);
    await document.fonts?.ready;
    window.print();
  }
}

export const pdfExporter: PdfExporter = new BrowserPrintExporter();
