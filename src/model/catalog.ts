/**
 * Component catalogue: each component declares its parameters (as form
 * fields), its default values and the children it accepts. Where each
 * component may be placed is in placement.ts.
 *
 * Labels are in French: they are shown to the author.
 */
import { DEFEAT_SYMBOLS, type BlockParams, type BlockType } from './types';
import { text } from './richtext';

export type Field =
  | { kind: 'text'; key: string; label: string; multiline?: boolean; placeholder?: string }
  | { kind: 'richtext'; key: string; label: string; placeholder?: string }
  | { kind: 'number'; key: string; label: string; min?: number; max?: number }
  | { kind: 'select'; key: string; label: string; options: { value: string; label: string }[] }
  | { kind: 'boolean'; key: string; label: string }
  | { kind: 'image'; key: string; label: string }
  | { kind: 'richlist'; key: string; label: string; itemLabel: string }
  | { kind: 'list'; key: string; label: string; itemLabel: string; fields: Field[]; newItem: () => object };

export type Family = 'Titres et texte' | 'Blocs de jeu' | 'Encarts' | 'Fin de journée';

export interface ComponentDef<T extends BlockType = BlockType> {
  type: T;
  label: string;
  family: Family;
  fields: Field[];
  defaults: () => BlockParams[T];
  /** Child component types accepted, for containers. */
  accepts?: BlockType[];
}

const NIGHT_STATUS_OPTIONS = [
  { value: 'mandatory', label: 'obligatoire' },
  { value: 'optional', label: 'optionnelle' },
  { value: 'either', label: "l'un ou l'autre" },
];

const defs: { [T in BlockType]: ComponentDef<T> } = {
  dayHeader: {
    type: 'dayHeader',
    label: 'En-tête de jour',
    family: 'Titres et texte',
    fields: [
      { kind: 'number', key: 'day', label: 'Numéro du jour', min: 1 },
      { kind: 'text', key: 'subtitle', label: 'Sous-titre (facultatif)' },
      { kind: 'text', key: 'environmentIcon', label: "Icône de l'environnement", placeholder: '◐' },
      { kind: 'text', key: 'environmentName', label: 'Environnement (facultatif)', placeholder: 'Obscur' },
      {
        kind: 'select',
        key: 'defeatSymbol',
        label: 'Encart de défaite',
        options: DEFEAT_SYMBOLS.map((s) => ({ value: s, label: s })),
      },
    ],
    defaults: () => ({ day: 1, subtitle: '', environmentIcon: '', environmentName: '', defeatSymbol: '●' }),
  },
  pageTitle: {
    type: 'pageTitle',
    label: 'Titre de page',
    family: 'Titres et texte',
    fields: [{ kind: 'text', key: 'text', label: 'Texte' }],
    defaults: () => ({ text: 'Titre' }),
  },
  lede: {
    type: 'lede',
    label: 'Chapeau',
    family: 'Titres et texte',
    fields: [{ kind: 'richtext', key: 'text', label: 'Texte' }],
    defaults: () => ({ text: text('Chapeau.') }),
  },
  step: {
    type: 'step',
    label: 'Étape',
    family: 'Titres et texte',
    fields: [{ kind: 'text', key: 'title', label: 'Titre' }],
    defaults: () => ({ title: 'Nouvelle étape' }),
    accepts: ['paragraph', 'list', 'choice', 'resultTable', 'shop'],
  },
  paragraph: {
    type: 'paragraph',
    label: 'Paragraphe',
    family: 'Titres et texte',
    fields: [{ kind: 'richtext', key: 'text', label: 'Texte' }],
    defaults: () => ({ text: text('Texte du paragraphe.') }),
  },
  list: {
    type: 'list',
    label: 'Liste',
    family: 'Titres et texte',
    fields: [{ kind: 'richlist', key: 'items', label: 'Éléments', itemLabel: 'Élément' }],
    defaults: () => ({ items: [text('Premier élément.')] }),
  },
  illustration: {
    type: 'illustration',
    label: 'Illustration',
    family: 'Titres et texte',
    fields: [
      { kind: 'image', key: 'image', label: 'Image' },
      { kind: 'text', key: 'alt', label: 'Texte alternatif' },
    ],
    defaults: () => ({ image: '', alt: '' }),
  },
  turnHint: {
    type: 'turnHint',
    label: 'Consigne de tourne',
    family: 'Titres et texte',
    fields: [{ kind: 'richtext', key: 'text', label: 'Texte' }],
    defaults: () => ({ text: text('Retourne la feuille.') }),
  },
  faceNote: {
    type: 'faceNote',
    label: 'Mention de face',
    family: 'Titres et texte',
    fields: [{ kind: 'text', key: 'text', label: 'Texte' }],
    defaults: () => ({ text: 'Mention de face' }),
  },
  choice: {
    type: 'choice',
    label: 'Choix',
    family: 'Blocs de jeu',
    fields: [
      { kind: 'richtext', key: 'prompt', label: "Phrase d'amorce (facultative)", placeholder: 'Choisis une seule action :' },
      {
        kind: 'list',
        key: 'options',
        label: 'Options',
        itemLabel: 'Option',
        fields: [
          { kind: 'text', key: 'label', label: 'Libellé en gras (facultatif)' },
          { kind: 'richtext', key: 'text', label: 'Texte' },
        ],
        newItem: () => ({ label: '', text: text('Nouvelle option.') }),
      },
      { kind: 'richtext', key: 'passOption', label: 'Option « ne rien faire » (facultative)' },
    ],
    defaults: () => ({
      prompt: [],
      options: [
        { label: '', text: text('Première option.') },
        { label: '', text: text('Deuxième option.') },
      ],
      passOption: [],
    }),
  },
  resultTable: {
    type: 'resultTable',
    label: 'Table de résultats',
    family: 'Blocs de jeu',
    fields: [
      { kind: 'text', key: 'die', label: 'Dé', placeholder: '1d6' },
      {
        kind: 'list',
        key: 'rows',
        label: 'Lignes',
        itemLabel: 'Ligne',
        fields: [
          { kind: 'text', key: 'range', label: 'Plage', placeholder: '1–2' },
          { kind: 'richtext', key: 'text', label: 'Résultat' },
        ],
        newItem: () => ({ range: '', text: [] }),
      },
      { kind: 'richtext', key: 'reroll', label: 'Règle de relance (facultative)' },
    ],
    defaults: () => ({
      die: '1d6',
      rows: [
        { range: '1–2', text: text('Résultat.') },
        { range: '3–4', text: text('Résultat.') },
        { range: '5–6', text: text('Résultat.') },
      ],
      reroll: [],
    }),
  },
  shop: {
    type: 'shop',
    label: 'Boutique',
    family: 'Blocs de jeu',
    fields: [
      {
        kind: 'list',
        key: 'items',
        label: 'Articles',
        itemLabel: 'Article',
        fields: [
          { kind: 'text', key: 'name', label: 'Nom' },
          { kind: 'text', key: 'detail', label: 'Précision (facultative)' },
          { kind: 'text', key: 'price', label: 'Prix', placeholder: '2 or' },
        ],
        newItem: () => ({ name: 'Article', detail: '', price: '1 or' }),
      },
    ],
    defaults: () => ({ items: [{ name: 'Article', detail: '', price: '1 or' }] }),
  },
  consequences: {
    type: 'consequences',
    label: 'Encart de conséquences',
    family: 'Encarts',
    fields: [{ kind: 'text', key: 'title', label: 'Titre (après ↻)' }],
    defaults: () => ({ title: 'Ce que tu ne savais pas' }),
    accepts: ['paragraph', 'list'],
  },
  endBanner: {
    type: 'endBanner',
    label: 'Bandeau de fin',
    family: 'Fin de journée',
    fields: [
      { kind: 'text', key: 'title', label: 'Titre (après ☾)' },
      { kind: 'text', key: 'instruction', label: 'Consigne' },
    ],
    defaults: () => ({ title: 'Fin du jour 1', instruction: 'Coche ce que tu fais cette nuit' }),
  },
  nightList: {
    type: 'nightList',
    label: 'Liste de nuit',
    family: 'Fin de journée',
    fields: [
      { kind: 'text', key: 'questTitle', label: 'Quête liée (facultative)', placeholder: 'quête de Joris' },
      {
        kind: 'list',
        key: 'rows',
        label: 'Lignes',
        itemLabel: 'Ligne',
        fields: [
          { kind: 'text', key: 'action', label: 'Action' },
          { kind: 'select', key: 'status', label: 'Statut', options: NIGHT_STATUS_OPTIONS },
          { kind: 'text', key: 'effect', label: 'Effet' },
          { kind: 'boolean', key: 'quest', label: 'Ligne de la quête liée' },
        ],
        newItem: () => ({ action: 'Action', status: 'optional', effect: '', quest: false }),
      },
    ],
    defaults: () => ({
      questTitle: '',
      rows: [
        { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
        { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
        { action: 'Torche', status: 'optional', effect: '−3 fatigue', quest: false },
      ],
    }),
  },
};

export const CATALOG = defs as { [T in BlockType]: ComponentDef<T> };

export const FAMILIES: Family[] = ['Titres et texte', 'Blocs de jeu', 'Encarts', 'Fin de journée'];

export function componentDef<T extends BlockType>(type: T): ComponentDef<T> {
  return CATALOG[type];
}

export function isContainer(type: BlockType): boolean {
  return !!CATALOG[type].accepts;
}

export const NIGHT_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  NIGHT_STATUS_OPTIONS.map((o) => [o.value, o.label]),
);
