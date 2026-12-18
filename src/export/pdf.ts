/**
 * The single « pack → PDF » interface. The rest of the app only knows
 * `PdfExporter`; the implementation can change (browser print today, a
 * Chromium job in a GitHub Action or a printer-specific pipeline later)
 * without touching anything else.
 */
import { applyFormat, type PageFormat } from '../config/formats';
import type { Pack } from '../model/types';

export interface PdfExporter {
  /** Label shown to the author. */
  readonly label: string;
  exportPdf(pack: Pack, format: PageFormat): Promise<void>;
}

/**
 * First implementation: the browser's print dialog, with `@page` set to the
 * chosen format, one face per page. It prints the page's print rendering of
 * the pack (every face, in order), which the editor keeps in sync with `pack`.
 */
export class BrowserPrintExporter implements PdfExporter {
  readonly label = 'Imprimer / PDF';

  async exportPdf(_pack: Pack, format: PageFormat): Promise<void> {
    applyFormat(format);
    await document.fonts?.ready;
    window.print();
  }
}

export const pdfExporter: PdfExporter = new BrowserPrintExporter();
