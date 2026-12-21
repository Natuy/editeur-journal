/**
 * Day skeletons: predefined day sheets the author picks when adding a sheet.
 * Each one creates the sheet with its components already placed and sample
 * texts to replace, drawn from the days of the Creuxval prototype. They are
 * declared here only; the tree's menu and the tests read this list.
 */
import { createBlock, createSheet } from './pack';
import { text } from './richtext';
import type { Block, Pack, Sheet, TemplateId } from './types';

export type SkeletonId = 'simpleDay' | 'combatDay' | 'longDay' | 'threeDays' | 'lastDay' | 'emptySingle' | 'emptyDouble';

export interface DaySkeleton {
  id: SkeletonId;
  label: string;
  /** One line for the menu: what the sheet holds, and the prototype day it follows. */
  description: string;
  template: TemplateId;
  /** Number of days the sheet covers. */
  days: number;
  /** Blocks of each face, for the sheet's first day and the pack's defeat symbol (empty: no badge). */
  faces: (day: number, defeatSymbol: string) => Block[][];
}

const header = (day: number, defeatSymbol: string) => createBlock('dayHeader', { day, defeatSymbol });
const step = (title: string, ...children: Block[]): Block => ({ ...createBlock('step', { title }), children });
const paragraph = (value: string) => createBlock('paragraph', { text: text(value) });
const turnHint = (value: string) => createBlock('turnHint', { text: text(value) });
const consequences = (title: string, ...items: string[]): Block => ({
  ...createBlock('consequences', { title }),
  children: [createBlock('list', { items: items.map((item) => ({ text: text(item), sub: [] })) })],
});
const dayEnd = (day: number): Block[] => [createBlock('endBanner', { title: `Fin du jour ${day}` }), createBlock('nightList')];
const choice = () =>
  createBlock('choice', {
    prompt: text('Choisis une seule action :'),
    options: [
      { label: '', text: text('Première option.') },
      { label: '', text: text('Deuxième option.') },
    ],
  });

export const DAY_SKELETONS: DaySkeleton[] = [
  {
    id: 'simpleDay',
    label: 'Jour simple',
    description: 'Simple page, 1 jour : un choix au recto, ses conséquences et la nuit au verso (comme le jour 5).',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du jour' }),
        step('Première étape', paragraph('Ce qui arrive au héros.'), choice()),
        turnHint('Retourne la feuille une fois ton choix fait.'),
      ],
      [consequences('Ce que tu ne savais pas', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …'), ...dayEnd(day)],
    ],
  },
  {
    id: 'combatDay',
    label: 'Jour avec combat',
    description: 'Simple page, 1 jour : une étape et un ennemi au recto, la suite du combat et la nuit au verso.',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du jour' }),
        step('La rencontre', paragraph("Ce qui mène au combat.")),
        createBlock('enemy'),
        turnHint('Retourne la feuille une fois le combat fini.'),
      ],
      [
        consequences('Après le combat', 'Si tu as gagné : …', 'Si tu as fui : …'),
        step('La suite', paragraph('Ce qui arrive après le combat.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'longDay',
    label: 'Grande journée',
    description: 'Double page, 1 jour : choix sur la face 1, étapes ouvertes sur les faces 2–3, conséquences et nuit sur la face 4 (comme les jours 1 et 6).',
    template: 'double',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du jour' }),
        createBlock('illustration'),
        step('Première étape', paragraph('Ce qui arrive au héros.'), choice()),
        turnHint('Ouvre la double page une fois ton choix fait.'),
      ],
      [step('Deuxième étape', paragraph('Ce que découvre le héros.'))],
      [step('Troisième étape', paragraph('Ce que tente le héros.'), createBlock('resultTable')), turnHint('Retourne la feuille.')],
      [
        consequences('Ce que tu ne savais pas', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …'),
        step('Dernière étape', paragraph('Comment se termine la journée.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'threeDays',
    label: 'Trois jours en double page',
    description: 'Double page, 3 jours : un jour par face, un combat le troisième jour, ses conséquences et la nuit sur la face 4 (comme les jours 2 à 4).',
    template: 'double',
    days: 3,
    faces: (day, symbol) => [
      [
        createBlock('pageTitle', { text: 'Titre des trois jours' }),
        createBlock('lede', { text: text('Ce qui attend le héros ces trois jours.') }),
        header(day, symbol),
        step('Première étape', paragraph('Ce qui arrive au héros.'), choice()),
        ...dayEnd(day),
      ],
      [
        header(day + 1, symbol),
        consequences('Hier', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …'),
        step('Deuxième étape', paragraph('Ce qui arrive au héros.')),
        ...dayEnd(day + 1),
      ],
      [header(day + 2, symbol), step('Troisième étape', paragraph("Ce qui mène au combat.")), createBlock('enemy'), turnHint('Retourne la feuille une fois le combat fini.')],
      [consequences('Après le combat', 'Si tu as gagné : …', 'Si tu as fui : …'), step('Quatrième étape', paragraph('Comment se termine la journée.')), ...dayEnd(day + 2)],
    ],
  },
  {
    id: 'lastDay',
    label: 'Dernier jour',
    description: 'Simple page, 1 jour : le combat final au recto, son issue et la fin du pack au verso, sans nuit (comme le jour 7).',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du dernier jour' }),
        createBlock('illustration'),
        step('Le dernier pas', paragraph("Ce qui mène au combat final.")),
        createBlock('enemy', { name: 'Ennemi final', hp: 14 }),
        turnHint('Retourne la feuille une fois le combat fini.'),
      ],
      [
        consequences('Après le combat', 'Si tu as gagné : …', 'Si tu as fui : …'),
        step('Le dénouement', paragraph('Comment se termine l’aventure.')),
        createBlock('endBanner', { title: 'Fin du pack', instruction: 'Range les feuilles et ouvre la face 3 de la chemise.' }),
      ],
    ],
  },
  {
    id: 'emptySingle',
    label: 'Feuille simple vide',
    description: 'Simple page, 1 jour, sans composant.',
    template: 'single',
    days: 1,
    faces: () => [[], []],
  },
  {
    id: 'emptyDouble',
    label: 'Feuille double vide',
    description: 'Double page, 1 jour, sans composant.',
    template: 'double',
    days: 1,
    faces: () => [[], [], [], []],
  },
];

export function daySkeleton(id: SkeletonId): DaySkeleton {
  const skeleton = DAY_SKELETONS.find((s) => s.id === id);
  if (!skeleton) throw new Error(`Unknown day skeleton: ${id}`);
  return skeleton;
}

/** A day sheet from a skeleton, its days following the pack's last day. */
export function createSkeletonSheet(pack: Pack, id: SkeletonId): Sheet {
  const skeleton = daySkeleton(id);
  const lastDay = Math.max(0, ...pack.sheets.filter((s) => s.role === 'day').flatMap((s) => s.days));
  const first = lastDay + 1;
  const days = Array.from({ length: skeleton.days }, (_, i) => first + i);
  const sheet = createSheet(skeleton.template, 'day', days);
  // The pack's first defeat encart; none declared yet: no badge, rather than one that points nowhere.
  const blocks = skeleton.faces(first, pack.data.defeats[0]?.symbol ?? '');
  sheet.faces.forEach((face, i) => (face.blocks = blocks[i] ?? []));
  return sheet;
}
