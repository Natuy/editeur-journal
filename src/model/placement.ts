/**
 * Where components may be placed, and the order rules (cahier des charges,
 * « Emplacements et imbrication »). The folder and the character flap come
 * with their components in lot 3.
 */
import { CATALOG } from './catalog';
import type { Block, BlockType, Face, SheetRole } from './types';

export type SurfaceKind = 'dayFace' | 'creationSheet' | 'questFlap';

export const SURFACE_LABELS: Record<SurfaceKind, string> = {
  dayFace: 'Face de jour',
  creationSheet: 'Feuille de création',
  questFlap: 'Rabat quêtes',
};

/** Components allowed directly on each surface. */
const DAY_FACE: BlockType[] = [
  'dayHeader',
  'pageTitle',
  'lede',
  'illustration',
  'paragraph',
  'step',
  'enemy',
  'consequences',
  'endBanner',
  'nightList',
  'turnHint',
  'faceNote',
];

export const SURFACE_ALLOWED: Record<SurfaceKind, BlockType[]> = {
  dayFace: DAY_FACE,
  creationSheet: [...DAY_FACE, 'rulesBox', 'cardChoice'],
  questFlap: ['faceNote', 'sectionTitle', 'counter', 'checkbox', 'track'],
};

export function surfaceOf(role: SheetRole): SurfaceKind {
  return role === 'creation' ? 'creationSheet' : role === 'questFlap' ? 'questFlap' : 'dayFace';
}

/** Types allowed at a position: on the face itself or inside a container. */
export function allowedTypes(surface: SurfaceKind, parent?: Block): BlockType[] {
  if (parent) return CATALOG[parent.type].accepts ?? [];
  return SURFACE_ALLOWED[surface];
}

export interface PlacementIssue {
  blockId: string;
  message: string;
}

/** Checks the placement and order rules of one face. */
export function checkFace(face: Face, surface: SurfaceKind): PlacementIssue[] {
  const issues: PlacementIssue[] = [];
  const allowed = SURFACE_ALLOWED[surface];
  face.blocks.forEach((block, i) => {
    if (!allowed.includes(block.type)) {
      issues.push({ blockId: block.id, message: `« ${CATALOG[block.type].label} » n'est pas autorisé ici.` });
    }
    checkChildren(block, issues);
    if (block.type === 'nightList' && face.blocks[i - 1]?.type !== 'endBanner') {
      issues.push({ blockId: block.id, message: 'Une liste de nuit suit toujours un bandeau de fin.' });
    }
    if (block.type === 'turnHint' && i !== face.blocks.length - 1) {
      issues.push({ blockId: block.id, message: 'La consigne de tourne est toujours le dernier composant de sa face.' });
    }
  });
  return issues;
}

function checkChildren(block: Block, issues: PlacementIssue[]): void {
  for (const child of block.children ?? []) {
    if (!(CATALOG[block.type].accepts ?? []).includes(child.type)) {
      issues.push({
        blockId: child.id,
        message: `« ${CATALOG[child.type].label} » ne peut pas être dans « ${CATALOG[block.type].label} ».`,
      });
    }
    checkChildren(child, issues);
  }
}
