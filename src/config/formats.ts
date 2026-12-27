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
  /**
   * Quest flap (rabat quêtes): same height as a face, text in two columns.
   * A column keeps the prototype's width, so lines break as in the prototype.
   */
  flap: { columns: number; columnWidthMm: number; gapMm: number };
  /**
   * Chemise (folder) face. OPEN QUESTION of the cahier des charges: an A3
   * folded in two (each face the size of a sheet) or a slightly larger format
   * so that the sheets slip inside. Provisionally the size of a face; change
   * it here only.
   */
  folder: { widthMm: number; heightMm: number };
}

/**
 * Rabat quêtes: an A5 page in landscape, whatever the format of the pack,
 * its text in columns.
 */
export const QUEST_FLAP = { widthMm: 210, heightMm: 148, columns: 3, gapMm: 6 } as const;

export interface FaceLayout {
  /** Content inset from the face edges. The content box is what must not overflow. */
  marginMm: { top: number; right: number; bottom: number; left: number };
  /** Distance from the trimmed edge that nothing printed should cross. Drawn as a guide. */
  safetyMm: number;
  /** Distance from the bottom edge to the folio baseline area. */
  folioBottomMm: number;
}

export const FORMATS = {
  A4: {
    id: 'A4',
    label: 'A4 (210 × 297 mm)',
    widthMm: 210,
    heightMm: 297,
    flap: { columns: 2, columnWidthMm: 66, gapMm: 8 },
    folder: { widthMm: 210, heightMm: 297 },
  },
  A5: {
    id: 'A5',
    label: 'A5 (148 × 210 mm)',
    widthMm: 148,
    heightMm: 210,
    flap: { columns: 2, columnWidthMm: 56, gapMm: 6 },
    folder: { widthMm: 148, heightMm: 210 },
  },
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

/**
 * Printing: below this resolution at its printed width, an illustration is
 * reported as too small (the usual minimum of printers).
 */
export const PRINT = { minDpi: 300 };

/** The logo of a universe keeps its proportions in this room, whatever the format. */
export const LOGO = { maxWidthMm: 80, maxHeightMm: 25 } as const;

/** Templates (gabarits): which faces a sheet has, and which are seen together. */
export interface Template {
  id: string;
  label: string;
  /** Faces in reading order; a nested array is a spread shown open (side by side). */
  layout: (string | string[])[];
  /** Folio printed at the foot of each face. */
  folio: boolean;
  /** Folio of each face when it differs from the face name. */
  folios?: string[];
  /** Fixed role of each face (chemise): decides its components and its look. */
  faceRoles?: string[];
  /** Size of the faces: a face of the format (default), a flap, the quest flap (A5 landscape) or the chemise. */
  size?: 'flap' | 'quest' | 'folder';
}

export const TEMPLATES = {
  single: { id: 'single', label: 'Feuille simple page', layout: ['Recto', 'Verso'], folio: true },
  double: {
    id: 'double',
    label: 'Feuille double page',
    layout: ['Face 1', ['Face 2', 'Face 3'], 'Face 4'],
    folio: true,
  },
  folder: {
    id: 'folder',
    label: 'Chemise',
    layout: ['Couverture', 'Défaite', 'Bilan', 'Dos'],
    folio: true,
    folios: ['Face 1', 'Face 2 · les feuilles du pack se glissent ici', 'Face 3', 'Face 4'],
    faceRoles: ['cover', 'defeat', 'review', 'back'],
    size: 'folder',
  },
  /** Chemise of a hub: face 3 is the departure (choice of the expedition); the chemise stays open during the expeditions. */
  hubFolder: {
    id: 'hubFolder',
    label: 'Chemise de hub',
    layout: ['Couverture', 'Défaite', 'Départ', 'Dos'],
    folio: true,
    folios: ['Face 1', 'Face 2 · les feuilles du pack se glissent ici', 'Face 3', 'Face 4'],
    faceRoles: ['cover', 'defeat', 'departure', 'back'],
    size: 'folder',
  },
  questFlap: { id: 'questFlap', label: 'Rabat quêtes', layout: ['Rabat quêtes'], folio: false, size: 'quest' },
  characterFlap: {
    id: 'characterFlap',
    label: 'Rabat personnage',
    layout: ['Rabat personnage'],
    folio: false,
    size: 'flap',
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

/** Width of the quest flap: its columns, their gaps and the side margins. */
export function flapWidthMm(format: PageFormat, layout: FaceLayout = FACE_LAYOUT): number {
  const { columns, columnWidthMm, gapMm } = format.flap;
  return layout.marginMm.left + columns * columnWidthMm + (columns - 1) * gapMm + layout.marginMm.right;
}

/** Size (mm) of a face: of the format, of a flap or of the chemise. */
export function faceSizeMm(format: PageFormat, size?: Template['size'], layout: FaceLayout = FACE_LAYOUT): { widthMm: number; heightMm: number } {
  if (size === 'folder') return { ...format.folder };
  if (size === 'quest') return { widthMm: QUEST_FLAP.widthMm, heightMm: QUEST_FLAP.heightMm };
  if (size === 'flap') return { widthMm: flapWidthMm(format, layout), heightMm: format.heightMm };
  return { widthMm: format.widthMm, heightMm: format.heightMm };
}

/** Width (mm) of the text column of a face: the content box, or one column of a flap. */
export function columnWidthMm(format: PageFormat, size?: Template['size'], layout: FaceLayout = FACE_LAYOUT): number {
  if (size === 'flap') return format.flap.columnWidthMm;
  if (size === 'quest') {
    const { widthMm, columns, gapMm } = QUEST_FLAP;
    return (widthMm - layout.marginMm.left - layout.marginMm.right - (columns - 1) * gapMm) / columns;
  }
  return faceSizeMm(format, size, layout).widthMm - layout.marginMm.left - layout.marginMm.right;
}

/** Height (mm) available to the content of a face. */
export function contentHeightMm(format: PageFormat, layout: FaceLayout = FACE_LAYOUT, size?: Template['size']): number {
  return faceSizeMm(format, size, layout).heightMm - layout.marginMm.top - layout.marginMm.bottom;
}

/** CSS custom properties describing a format, consumed by the stylesheets. */
export function formatCssVars(format: PageFormat, layout: FaceLayout = FACE_LAYOUT): Record<string, string> {
  const m = layout.marginMm;
  return {
    '--face-w': `${format.widthMm}mm`,
    '--flap-w': `${flapWidthMm(format, layout)}mm`,
    '--flap-columns': String(format.flap.columns),
    '--flap-gap': `${format.flap.gapMm}mm`,
    '--face-h': `${format.heightMm}mm`,
    '--quest-w': `${QUEST_FLAP.widthMm}mm`,
    '--quest-h': `${QUEST_FLAP.heightMm}mm`,
    '--quest-columns': String(QUEST_FLAP.columns),
    '--quest-gap': `${QUEST_FLAP.gapMm}mm`,
    '--folder-w': `${format.folder.widthMm}mm`,
    '--folder-h': `${format.folder.heightMm}mm`,
    '--face-mt': `${m.top}mm`,
    '--face-mr': `${m.right}mm`,
    '--face-mb': `${m.bottom}mm`,
    '--face-ml': `${m.left}mm`,
    '--face-safety': `${layout.safetyMm}mm`,
    '--logo-w': `${LOGO.maxWidthMm}mm`,
    '--logo-h': `${LOGO.maxHeightMm}mm`,
    '--face-folio-bottom': `${layout.folioBottomMm}mm`,
  };
}

/** The `@page` rules for printing faces of this format, one face per sheet; flaps and chemise use named pages. */
export function pageRule(format: PageFormat): string {
  return (
    `@page { size: ${format.widthMm}mm ${format.heightMm}mm; margin: 0; }\n` +
    `@page flap { size: ${flapWidthMm(format)}mm ${format.heightMm}mm; margin: 0; }\n` +
    `@page quest { size: ${QUEST_FLAP.widthMm}mm ${QUEST_FLAP.heightMm}mm; margin: 0; }\n` +
    `@page folder { size: ${format.folder.widthMm}mm ${format.folder.heightMm}mm; margin: 0; }`
  );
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
