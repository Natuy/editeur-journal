/**
 * Page formats and templates: the single place where face dimensions,
 * margins and the safety zone are written. Nothing else in the code or
 * the CSS may hard-code a dimension: it reads these values, which are
 * published as CSS custom properties by `applyFormat`.
 */

export interface PageFormat {
  id: string;
  /** Label shown to the author. */
  label: string;
  widthMm: number;
  heightMm: number;
}

export interface FaceLayout {
  /** Content inset from the face edges. The content box is what must not overflow. */
  marginMm: { top: number; right: number; bottom: number; left: number };
  /** Distance from the trimmed edge that nothing printed should cross. Drawn as a guide. */
  safetyMm: number;
  /** Distance from the bottom edge to the folio baseline area. */
  folioBottomMm: number;
}

export const FORMATS = {
  A4: { id: 'A4', label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  A5: { id: 'A5', label: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210 },
} as const satisfies Record<string, PageFormat>;

export type FormatId = keyof typeof FORMATS;

export const DEFAULT_FORMAT: FormatId = 'A4';

/**
 * Margins are the same for every format: the text keeps its printed size,
 * so a smaller format holds less text (the overflow check tells the author).
 */
export const FACE_LAYOUT: FaceLayout = {
  marginMm: { top: 12, right: 12, bottom: 14, left: 12 },
  safetyMm: 5,
  folioBottomMm: 5,
};

/** Templates (gabarits): which faces a sheet has, and which are seen together. */
export interface Template {
  id: string;
  label: string;
  /** Faces in reading order; a nested array is a spread shown open (side by side). */
  layout: (string | string[])[];
}

export const TEMPLATES = {
  single: { id: 'single', label: 'Feuille simple page', layout: ['Recto', 'Verso'] },
  double: {
    id: 'double',
    label: 'Feuille double page',
    layout: ['Face 1', ['Face 2', 'Face 3'], 'Face 4'],
  },
} as const satisfies Record<string, Template>;

export type TemplateId = keyof typeof TEMPLATES;

export const MM_PER_INCH = 25.4;
/** CSS reference pixel: 96 px per inch, whatever the screen. */
export const CSS_PX_PER_INCH = 96;

export function pxToMm(px: number): number {
  return (px * MM_PER_INCH) / CSS_PX_PER_INCH;
}

export function mmToPx(mm: number): number {
  return (mm * CSS_PX_PER_INCH) / MM_PER_INCH;
}

/** Height (mm) available to the content of a face. */
export function contentHeightMm(format: PageFormat, layout: FaceLayout = FACE_LAYOUT): number {
  return format.heightMm - layout.marginMm.top - layout.marginMm.bottom;
}

/** CSS custom properties describing a format, consumed by the stylesheets. */
export function formatCssVars(format: PageFormat, layout: FaceLayout = FACE_LAYOUT): Record<string, string> {
  const m = layout.marginMm;
  return {
    '--face-w': `${format.widthMm}mm`,
    '--face-h': `${format.heightMm}mm`,
    '--face-mt': `${m.top}mm`,
    '--face-mr': `${m.right}mm`,
    '--face-mb': `${m.bottom}mm`,
    '--face-ml': `${m.left}mm`,
    '--face-safety': `${layout.safetyMm}mm`,
    '--face-folio-bottom': `${layout.folioBottomMm}mm`,
  };
}

/** The `@page` rule for printing faces of this format, one face per sheet. */
export function pageRule(format: PageFormat): string {
  return `@page { size: ${format.widthMm}mm ${format.heightMm}mm; margin: 0; }`;
}

/** Publishes the format to the document (CSS variables and print page size). */
export function applyFormat(format: PageFormat, root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(formatCssVars(format))) {
    root.style.setProperty(name, value);
  }
  root.dataset.format = format.id;
  let style = document.getElementById('page-rule') as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = 'page-rule';
    document.head.append(style);
  }
  style.textContent = pageRule(format);
}
