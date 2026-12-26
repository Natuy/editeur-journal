/**
 * Where components may be placed, and the order rules (cahier des charges,
 * « Emplacements et imbrication »).
 */
import { TEMPLATES } from '../config/formats';
import { CATALOG } from './catalog';
import type { Block, BlockType, Face, Sheet } from './types';

export type SurfaceKind =
  | 'dayFace'
  | 'creationSheet'
  | 'folderCover'
  | 'folderDefeat'
  | 'folderReview'
  | 'folderBack'
  | 'folderDeparture'
  | 'referenceFace'
  | 'locationRecto'
  | 'locationVerso'
  | 'eventFace'
  | 'returnFace'
  | 'questFlap'
  | 'characterFlap';

export const SURFACE_LABELS: Record<SurfaceKind, string> = {
  dayFace: 'Face de jour',
  creationSheet: 'Feuille de création',
  folderCover: 'Chemise, couverture',
  folderDefeat: 'Chemise, défaite',
  folderReview: 'Chemise, bilan',
  folderBack: 'Chemise, dos',
  folderDeparture: 'Chemise de hub, départ',
  referenceFace: 'Feuille de référence',
  locationRecto: 'Feuille de lieu ou de remplacement, recto',
  locationVerso: 'Feuille de lieu ou de remplacement, verso',
  eventFace: "Feuille d'événement",
  returnFace: 'Feuille de retour',
  questFlap: 'Rabat quêtes',
  characterFlap: 'Rabat personnage',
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
  // A day may send the player to a location of the pack.
  dayFace: [...DAY_FACE, 'faceLink'],
  creationSheet: [...DAY_FACE, 'rulesBox', 'cardChoice'],
  folderCover: ['faceNote', 'packNumber', 'pageTitle', 'illustration', 'synopsis', 'techSheet'],
  folderDefeat: ['faceNote', 'pageTitle', 'lede', 'defeatBox', 'rulesBox'],
  // An expedition's bilan ends with a renvoi to its return sheet.
  folderReview: ['faceNote', 'pageTitle', 'step', 'nextPack', 'faceLink'],
  folderBack: ['faceNote', 'pageTitle', 'lede', 'sectionTitle', 'echoLine', 'freeText', 'pocket'],
  // Hubs and expeditions (cahier hub et expéditions, « Emplacements des nouveaux
  // composants »). The Titre de rubrique is added to the reference faces: the
  // prototype titles « Les lieux » and « Les nuits » with it.
  folderDeparture: ['faceNote', 'pageTitle', 'expeditionChoice', 'numberedList'],
  referenceFace: [
    'pageTitle',
    'lede',
    'faceNote',
    'sectionTitle',
    'illustration',
    'paragraph',
    'rulesBox',
    'locationIndex',
    'daySlots',
    'calendar',
    'endBanner',
    'nightList',
  ],
  locationRecto: ['locationHeader', 'lockNotice', 'pageTitle', 'step', 'enemy', 'turnHint', 'faceLink'],
  locationVerso: ['locationHeader', 'pageTitle', 'list', 'shop', 'paragraph', 'faceLink'],
  eventFace: [...DAY_FACE, 'faceLink'],
  // The return sheets of the prototype title « La première nuit » with a Titre de rubrique.
  returnFace: [...DAY_FACE, 'faceLink', 'locationChange', 'tierTable', 'sectionTitle'],
  questFlap: ['faceNote', 'sectionTitle', 'counter', 'checkbox', 'track', 'columnBreak'],
  characterFlap: ['faceNote', 'sectionTitle', 'traitBox', 'counter', 'track', 'gauge', 'checkbox', 'slot', 'groupSheet', 'helpBox', 'freeText', 'columnBreak'],
};

/** Components an old pack may still hold, shown and removable, but no longer offered (lot 11). */
export const RETIRED: readonly BlockType[] = ['locationChange'];

const FOLDER_SURFACES: Record<string, SurfaceKind> = {
  cover: 'folderCover',
  defeat: 'folderDefeat',
  review: 'folderReview',
  departure: 'folderDeparture',
  back: 'folderBack',
};

/** Surface of a face: from the sheet's role and, on the chemise, the face's fixed role. */
export function surfaceOf(sheet: Pick<Sheet, 'role' | 'template'>, faceIndex = 0): SurfaceKind {
  switch (sheet.role) {
    case 'creation':
      return 'creationSheet';
    case 'questFlap':
      return 'questFlap';
    case 'characterFlap':
      return 'characterFlap';
    case 'reference':
      return 'referenceFace';
    case 'location':
    case 'replacement':
      return faceIndex === 0 ? 'locationRecto' : 'locationVerso';
    case 'event':
      return 'eventFace';
    case 'return':
      return 'returnFace';
    case 'folder': {
      const roles: readonly string[] = (TEMPLATES[sheet.template] as { faceRoles?: readonly string[] }).faceRoles ?? [];
      return FOLDER_SURFACES[roles[faceIndex]] ?? 'folderCover';
    }
    default:
      return 'dayFace';
  }
}

/** Types allowed at a position: on the face itself or inside a container. */
export function allowedTypes(surface: SurfaceKind, parent?: Block): BlockType[] {
  if (parent) return CATALOG[parent.type].accepts ?? [];
  return SURFACE_ALLOWED[surface].filter((t) => !RETIRED.includes(t));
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
