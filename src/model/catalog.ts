/**
 * Component catalogue: each component declares its parameters (as form
 * fields), its default values and the children it accepts. Where each
 * component may be placed is in placement.ts.
 *
 * Labels are in French: they are shown to the author.
 */
import { DEFEAT_SYMBOLS, type BlockParams, type BlockType } from './types';
import { text } from './richtext';

/** Pack data a field can point to. `checkTarget`: landmark, quest or quest step (a DataRef). */
export type DataSource = 'environments' | 'tracks' | 'resources' | 'checkTarget';

interface FieldBase {
  key: string;
  label: string;
  /** Shown only when this returns true for the current values. */
  when?: (values: Record<string, unknown>) => boolean;
}

export type Field = FieldBase &
  (
    | { kind: 'text'; multiline?: boolean; placeholder?: string }
    | { kind: 'richtext'; placeholder?: string }
    | { kind: 'number'; min?: number; max?: number }
    /** Number that may be left empty (null). */
    | { kind: 'optnumber'; min?: number; max?: number }
    | { kind: 'select'; options: { value: string; label: string }[] }
    | { kind: 'boolean' }
    | { kind: 'image' }
    | { kind: 'data'; source: DataSource; none: string }
    | { kind: 'richlist'; itemLabel: string }
    | { kind: 'textlist'; itemLabel: string }
    | { kind: 'list'; itemLabel: string; fields: Field[]; newItem: () => object }
  );

export type Family = 'Titres et texte' | 'Blocs de jeu' | 'Encarts' | 'Combat' | 'Fin de journée' | 'Rabats';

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

export const NIGHT_ROW_FIELDS: Field[] = [
  { kind: 'text', key: 'action', label: 'Action' },
  { kind: 'select', key: 'status', label: 'Statut', options: NIGHT_STATUS_OPTIONS },
  { kind: 'text', key: 'effect', label: 'Effet' },
  { kind: 'boolean', key: 'quest', label: 'Ligne de la quête liée' },
];

const defs: { [T in BlockType]: ComponentDef<T> } = {
  dayHeader: {
    type: 'dayHeader',
    label: 'En-tête de jour',
    family: 'Titres et texte',
    fields: [
      { kind: 'number', key: 'day', label: 'Numéro du jour', min: 1 },
      { kind: 'text', key: 'subtitle', label: 'Sous-titre (facultatif)' },
      { kind: 'data', key: 'environment', label: 'Environnement', source: 'environments', none: 'Aucun' },
      {
        kind: 'select',
        key: 'defeatSymbol',
        label: 'Encart de défaite',
        options: DEFEAT_SYMBOLS.map((s) => ({ value: s, label: s })),
      },
    ],
    defaults: () => ({ day: 1, subtitle: '', environment: '', defeatSymbol: '●' }),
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
    accepts: ['paragraph', 'list', 'choice', 'cardChoice', 'resultTable', 'shop', 'track', 'enemy'],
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
      { kind: 'boolean', key: 'common', label: 'Commencer par les lignes communes du pack' },
      { kind: 'text', key: 'questTitle', label: 'Quête liée (facultative)', placeholder: 'quête de Joris' },
      {
        kind: 'list',
        key: 'rows',
        label: 'Lignes',
        itemLabel: 'Ligne',
        fields: NIGHT_ROW_FIELDS,
        newItem: () => ({ action: 'Action', status: 'optional', effect: '', quest: false }),
      },
    ],
    defaults: () => ({ common: true, questTitle: '', rows: [] }),
  },
  cardChoice: {
    type: 'cardChoice',
    label: 'Choix en cartes',
    family: 'Blocs de jeu',
    fields: [
      {
        kind: 'list',
        key: 'cards',
        label: 'Cartes',
        itemLabel: 'Carte',
        fields: [
          { kind: 'text', key: 'title', label: 'Titre' },
          { kind: 'richtext', key: 'text', label: 'Description' },
        ],
        newItem: () => ({ title: 'Carte', text: text('Description.') }),
      },
    ],
    defaults: () => ({
      cards: [
        { title: 'Première carte', text: text('Description.') },
        { title: 'Deuxième carte', text: text('Description.') },
      ],
    }),
  },
  track: {
    type: 'track',
    label: 'Piste de cases',
    family: 'Blocs de jeu',
    fields: [
      { kind: 'data', key: 'track', label: 'Piste déclarée', source: 'tracks', none: 'Aucune (piste libre)' },
      { kind: 'text', key: 'label', label: 'Libellé (vide : nom de la piste)' },
      { kind: 'number', key: 'boxes', label: 'Nombre de cases', min: 1, max: 40, when: (v) => !v.track },
      { kind: 'boolean', key: 'countdown', label: 'Style compte à rebours', when: (v) => !v.track },
    ],
    defaults: () => ({ track: '', label: 'Piste', boxes: 3, countdown: false }),
  },
  enemy: {
    type: 'enemy',
    label: 'Bloc ennemi',
    family: 'Combat',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'number', key: 'hp', label: 'PV', min: 1, max: 60 },
      { kind: 'richlist', key: 'preparation', label: 'Lignes de préparation (facultatives)', itemLabel: 'Ligne' },
      { kind: 'richtext', key: 'attack', label: 'Ton attaque : seuil, dégâts et variantes', placeholder: '2d6 + Force ≥ 7 inflige 2 dégâts.' },
      { kind: 'text', key: 'intentDie', label: "Dé d'intention", placeholder: '1d6' },
      { kind: 'text', key: 'intentNote', label: 'Après « Son intention »', placeholder: 'à lancer après ton attaque' },
      {
        kind: 'list',
        key: 'intents',
        label: "Table d'intention",
        itemLabel: 'Ligne',
        fields: [
          { kind: 'text', key: 'range', label: 'Plage ou état', placeholder: '1–2, Rage…' },
          { kind: 'richtext', key: 'text', label: 'Effet' },
        ],
        newItem: () => ({ range: '', text: [] }),
      },
    ],
    defaults: () => ({
      name: 'Ennemi',
      hp: 8,
      preparation: [],
      attack: text('2d6 + Force ≥ 7 inflige 2 dégâts.'),
      intentDie: '1d6',
      intentNote: 'à lancer après ton attaque',
      intents: [
        { range: '1–2', text: text('Il hésite et ne fait rien.') },
        { range: '3–4', text: text('Tu perds 2 PV.') },
        { range: '5–6', text: text('Tu perds 3 PV.') },
      ],
    }),
    accepts: ['track'],
  },
  rulesBox: {
    type: 'rulesBox',
    label: 'Encart de règles',
    family: 'Encarts',
    fields: [
      {
        kind: 'list',
        key: 'rules',
        label: 'Règles',
        itemLabel: 'Règle',
        fields: [
          { kind: 'richtext', key: 'term', label: 'Terme en gras (vide : ligne libre)' },
          { kind: 'richtext', key: 'text', label: 'Explication' },
        ],
        newItem: () => ({ term: text('Terme'), text: text('Explication.') }),
      },
    ],
    defaults: () => ({ rules: [{ term: text('Terme'), text: text('Explication.') }] }),
  },
  sectionTitle: {
    type: 'sectionTitle',
    label: 'Titre de rubrique',
    family: 'Rabats',
    fields: [{ kind: 'text', key: 'text', label: 'Texte' }],
    defaults: () => ({ text: 'Rubrique' }),
  },
  counter: {
    type: 'counter',
    label: 'Compteur',
    family: 'Rabats',
    fields: [
      { kind: 'data', key: 'resource', label: 'Ressource déclarée', source: 'resources', none: 'Aucune (compteur libre)' },
      { kind: 'text', key: 'label', label: 'Libellé (vide : nom de la ressource)' },
      { kind: 'optnumber', key: 'start', label: 'Valeur de départ (vide : quantité de la ressource, ou rien)' },
      { kind: 'optnumber', key: 'max', label: 'Maximum (facultatif)', min: 1 },
    ],
    defaults: () => ({ resource: '', label: 'Compteur', start: 0, max: null }),
  },
  checkbox: {
    type: 'checkbox',
    label: 'Case à cocher',
    family: 'Rabats',
    fields: [
      { kind: 'data', key: 'ref', label: 'Repère, quête ou étape de quête', source: 'checkTarget', none: 'Aucun (case libre)' },
      { kind: 'text', key: 'label', label: 'Libellé', when: (v) => !v.ref },
      { kind: 'text', key: 'reminder', label: "Rappel d'effet (vide : rappel du repère)" },
    ],
    defaults: () => ({ ref: null, label: 'Case', reminder: '' }),
  },
};

export const CATALOG = defs as { [T in BlockType]: ComponentDef<T> };

export const FAMILIES: Family[] = ['Titres et texte', 'Blocs de jeu', 'Encarts', 'Combat', 'Fin de journée', 'Rabats'];

export function componentDef<T extends BlockType>(type: T): ComponentDef<T> {
  return CATALOG[type];
}

export function isContainer(type: BlockType): boolean {
  return !!CATALOG[type].accepts;
}

export const NIGHT_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  NIGHT_STATUS_OPTIONS.map((o) => [o.value, o.label]),
);

/** Components that carry effects (« Effets » tab). */
export const EFFECT_TYPES: BlockType[] = ['step', 'consequences', 'nightList'];
