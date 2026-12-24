/**
 * The single « pack → PDF » interface. The rest of the app only knows
 * `PdfExporter`; the implementation can change (browser print today, a
 * Chromium job in a GitHub Action or a printer-specific pipeline later)
 * without touching anything else.
 */
import { applyFormat, type PageFormat } from '../config/formats';
import type { Pack } from '../model/types';

/** What is printed: a pack, or the creation sheet common to all packs (never printed with one). */
export type PdfPart = 'pack' | 'creation';

export interface PdfExporter {
  /** Label shown to the author. */
  readonly label: string;
  exportPdf(pack: Pack, format: PageFormat, part?: PdfPart): Promise<void>;
}

/**
 * First implementation: the browser's print dialog, with `@page` set to the
 * chosen format, one face per page. It prints the page's print rendering of
 * the pack (every face, in order), which the editor keeps in sync with `pack`.
 */
export class BrowserPrintExporter implements PdfExporter {
  readonly label = 'Imprimer / PDF';

  async exportPdf(_pack: Pack, format: PageFormat, part: PdfPart = 'pack'): Promise<void> {
    applyFormat(format);
    await document.fonts?.ready;
    // Read by the print rules of the pack's rendering (app.css).
    document.documentElement.dataset.print = part;
    window.addEventListener('afterprint', () => delete document.documentElement.dataset.print, { once: true });
    window.print();
  }
}

export const pdfExporter: PdfExporter = new BrowserPrintExporter();
