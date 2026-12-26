/**
 * Component catalogue: each component declares its parameters (as form
 * fields), its default values and the children it accepts. Where each
 * component may be placed is in placement.ts.
 *
 * Labels are in French: they are shown to the author.
 */
import { DEFEAT_SYMBOLS, type BlockParams, type BlockType } from './types';
import { text } from './richtext';

/** Pack data a field can point to. `checkTarget`: landmark, quest, quest step or box of the character sheet (a DataRef). */
export type DataSource =
  | 'environments'
  | 'tracks'
  | 'resources'
  | 'checkTarget'
  | 'defeats'
  | 'echoes'
  | 'events'
  | 'packs'
  | 'locations'
  | 'expeditions'
  /** A face of the pack (« face:<sheet>:<index> ») or another pack of the campaign (« pack:<id> »). */
  | 'faces'
  /** What a Table de paliers follows: a track or a resource of the pack data. */
  | 'tierValues'
  /** Locations of the hub the pack leaves from (« @<hub>/<id> »). */
  | 'hubLocations'
  /** Enemies of the pack data. */
  | 'enemies'
  /** Values of the character sheet, which may give the maximum of a gauge. */
  | 'playerValues'
  /** Elements of the character sheet that hold a number. */
  | 'playerCounts'
  /** Slots and groups of the character sheet. */
  | 'playerSlots'
  | 'playerGroups';

interface FieldBase {
  key: string;
  label: string;
  /** Shown only when this returns true for the current values. */
  when?: (values: Record<string, unknown>) => boolean;
  /** A setting seldom needed, folded under « Réglages rares »; returns true when the current values use it (the group opens unfolded). */
  rare?: (values: Record<string, unknown>) => boolean;
}

export type Field = FieldBase &
  (
    /** `refs`: « §N » and « jour N » written in it become renvois (see refs.ts). */
    /** `suggestions`: values offered while typing (symbols); any value may be typed. */
    | { kind: 'text'; multiline?: boolean; placeholder?: string; refs?: boolean; suggestions?: string[] }
    | { kind: 'richtext'; placeholder?: string }
    | { kind: 'number'; min?: number; max?: number }
    /** Number that may be left empty (null). */
    | { kind: 'optnumber'; min?: number; max?: number }
    | { kind: 'select'; options: { value: string; label: string }[] }
    | { kind: 'boolean' }
    | { kind: 'image' }
    | { kind: 'data'; source: DataSource; none: string }
    /** Several elements of the pack data, ticked; none ticked means all (`all` says so). */
    | { kind: 'datalist'; source: DataSource; all: string }
    | { kind: 'richlist'; itemLabel: string }
    | { kind: 'textlist'; itemLabel: string }
    | { kind: 'list'; itemLabel: string; fields: Field[]; newItem: () => object }
  );

export type Family = 'Titres et texte' | 'Blocs de jeu' | 'Encarts' | 'Combat' | 'Fin de journée' | 'Hub' | 'Chemise' | 'Rabats';

export interface ComponentDef<T extends BlockType = BlockType> {
  type: T;
  label: string;
  family: Family;
  fields: Field[];
  defaults: () => BlockParams[T];
  /** Child component types accepted, for containers. */
  accepts?: BlockType[];
  /** Where the component takes its content from, shown to the author. */
  note?: string;
}

const NIGHT_STATUS_OPTIONS = [
  { value: 'mandatory', label: 'obligatoire' },
  { value: 'optional', label: 'optionnelle' },
  { value: 'either', label: "l'un ou l'autre" },
];

export const NIGHT_ROW_FIELDS: Field[] = [
  { kind: 'text', key: 'action', label: 'Action', refs: true },
  { kind: 'select', key: 'status', label: 'Statut', options: NIGHT_STATUS_OPTIONS },
  { kind: 'text', key: 'effect', label: 'Effet', refs: true },
  { kind: 'boolean', key: 'quest', label: 'Ligne de la quête liée' },
  { kind: 'boolean', key: 'group', label: 'Ligne du groupe titré (sous-titre libre)' },
];

const defs: { [T in BlockType]: ComponentDef<T> } = {
  dayHeader: {
    type: 'dayHeader',
    label: 'En-tête de jour',
    family: 'Titres et texte',
    note: 'Sur une feuille de retour, la ligne devient « Retour à Salicorne · 2 jours » : le numéro est alors le nombre de jours en ville.',
    fields: [
      { kind: 'number', key: 'day', label: 'Numéro du jour', min: 1 },
      { kind: 'text', key: 'subtitle', label: 'Sous-titre (facultatif)' },
      { kind: 'data', key: 'environment', label: 'Environnement', source: 'environments', none: 'Aucun' },
      { kind: 'text', key: 'defeatSymbol', label: 'Encart de défaite (symbole ; vide : pas de badge)', suggestions: [...DEFEAT_SYMBOLS] },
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
    accepts: ['paragraph', 'list', 'choice', 'cardChoice', 'resultTable', 'shop', 'track', 'enemy', 'sortColumns', 'numberedList', 'faceLink', 'tierTable'],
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
    fields: [
      {
        kind: 'list',
        key: 'items',
        label: 'Éléments',
        itemLabel: 'Élément',
        fields: [
          { kind: 'richtext', key: 'text', label: 'Texte' },
          { kind: 'richlist', key: 'sub', label: 'Sous-éléments (facultatifs)', itemLabel: 'Sous-élément' },
        ],
        newItem: () => ({ text: text('Nouvel élément.'), sub: [] }),
      },
    ],
    defaults: () => ({ items: [{ text: text('Premier élément.'), sub: [] }] }),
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
    fields: [{ kind: 'text', key: 'text', label: 'Texte', refs: true }],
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
        kind: 'select',
        key: 'variant',
        label: 'Variante',
        options: [
          { value: 'items', label: 'Articles' },
          { value: 'services', label: 'Services (prix, effet, limite)' },
        ],
      },
      {
        kind: 'list',
        key: 'items',
        label: 'Articles',
        itemLabel: 'Article',
        fields: [
          { kind: 'text', key: 'name', label: 'Nom' },
          { kind: 'text', key: 'detail', label: 'Précision (facultative)' },
          { kind: 'text', key: 'price', label: 'Prix', placeholder: '2 or' },
          { kind: 'text', key: 'effect', label: 'Effet (facultatif : ajoute la colonne)', refs: true },
          { kind: 'data', key: 'resource', label: 'Ressource obtenue (génère son effet)', source: 'resources', none: 'Aucune' },
          {
            kind: 'select',
            key: 'limit',
            label: "Limite d'usage (services)",
            options: [
              { value: '', label: 'Aucune' },
              { value: 'visit', label: 'Par visite' },
              { value: 'day', label: 'Par jour' },
              { value: 'stay', label: 'Par séjour' },
            ],
          },
        ],
        newItem: () => ({ name: 'Article', detail: '', price: '1 or', effect: '', resource: '', limit: '' }),
      },
      { kind: 'text', key: 'priceNote', label: 'Note de prix variable (facultative)', placeholder: 'Prix de base : +1 or si…', refs: true },
    ],
    defaults: () => ({ items: [{ name: 'Article', detail: '', price: '1 or' }], variant: 'items', priceNote: '' }),
  },
  consequences: {
    type: 'consequences',
    label: 'Encart de conséquences',
    family: 'Encarts',
    fields: [{ kind: 'text', key: 'title', label: 'Titre (après ↻)' }],
    defaults: () => ({ title: 'Ce que tu ne savais pas' }),
    accepts: ['paragraph', 'list', 'tierTable'],
  },
  endBanner: {
    type: 'endBanner',
    label: 'Bandeau de fin',
    family: 'Fin de journée',
    fields: [
      { kind: 'text', key: 'title', label: 'Titre (après ☾)', refs: true },
      { kind: 'text', key: 'instruction', label: 'Consigne', refs: true },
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
      { kind: 'text', key: 'groupTitle', label: 'Sous-titre du groupe (facultatif)', placeholder: 'Où dors-tu ?' },
      {
        kind: 'list',
        key: 'rows',
        label: 'Lignes',
        itemLabel: 'Ligne',
        fields: NIGHT_ROW_FIELDS,
        newItem: () => ({ action: 'Action', status: 'optional', effect: '', quest: false }),
      },
    ],
    defaults: () => ({ common: true, questTitle: '', rows: [], groupTitle: '' }),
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
      { kind: 'data', key: 'track', label: 'Piste ou bloc de cases déclaré', source: 'tracks', none: 'Aucune (piste libre)' },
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
      { kind: 'data', key: 'enemy', label: 'Ennemi déclaré (renvoi)', source: 'enemies', none: 'Aucun : carte saisie ici', rare: (v) => !!v.enemy },
      { kind: 'boolean', key: 'compact', label: 'Rappel court : nom et PV, « même carte qu’au jour… »', when: (v) => !!v.enemy, rare: (v) => !!v.compact },
      { kind: 'text', key: 'name', label: 'Nom', when: (v) => !v.enemy },
      { kind: 'text', key: 'name', label: "Nom (vide : celui de l'ennemi déclaré)", when: (v) => !!v.enemy },
      { kind: 'number', key: 'hp', label: 'PV', min: 1, max: 60, when: (v) => !v.enemy },
      { kind: 'number', key: 'count', label: "Nombre d'ennemis (une piste de PV chacun)", min: 1, max: 9, rare: (v) => Number(v.count ?? 1) > 1 },
      { kind: 'number', key: 'countMax', label: 'Nombre sous condition (0 : aucun)', min: 0, max: 9, rare: (v) => !!v.countMax },
      { kind: 'text', key: 'countCondition', label: 'Condition', placeholder: 'Camp alerté', when: (v) => Number(v.countMax) > Number(v.count ?? 1), rare: () => true },
      { kind: 'text', key: 'groupNote', label: 'Mention sous les PV (groupe)', placeholder: 'Une intention par bandit debout.', rare: (v) => !!v.groupNote },
      { kind: 'richlist', key: 'preparation', label: 'Lignes de préparation (facultatives)', itemLabel: 'Ligne', when: (v) => !v.enemy, rare: (v) => (v.preparation as unknown[]).length > 0 },
      { kind: 'richtext', key: 'attack', label: 'Ton attaque : seuil, dégâts et variantes', placeholder: '2d6 + Force ≥ 7 inflige 2 dégâts.', when: (v) => !v.enemy },
      { kind: 'text', key: 'intentDie', label: "Dé d'intention", placeholder: '1d6', when: (v) => !v.enemy, rare: (v) => String(v.intentDie).trim() !== '1d6' },
      { kind: 'text', key: 'intentNote', label: 'Après « Son intention »', placeholder: 'à lancer après ton attaque', when: (v) => !v.enemy, rare: () => false },
      {
        kind: 'list',
        when: (v) => !v.enemy,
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
        { range: '1–2', text: text('Il hésite et ne fait rien.'), effect: { damage: 0, heal: 0, nextAttack: 0 } },
        { range: '3–4', text: text('Tu perds 2 PV.'), effect: { damage: 2, heal: 0, nextAttack: 0 } },
        { range: '5–6', text: text('Tu perds 3 PV.'), effect: { damage: 3, heal: 0, nextAttack: 0 } },
      ],
      combat: { stat: 'game:force', threshold: 7, damage: 2, variant: null, preparation: null },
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
  columnBreak: {
    type: 'columnBreak',
    label: 'Saut de colonne',
    family: 'Rabats',
    fields: [],
    note: 'Sur une face en colonnes (les rabats), ce qui suit commence en haut de la colonne suivante. Rien ne s’imprime.',
    defaults: () => ({}),
  },
  counter: {
    type: 'counter',
    label: 'Compteur',
    family: 'Rabats',
    fields: [
      { kind: 'data', key: 'resource', label: 'Ressource ou élément du joueur', source: 'resources', none: 'Aucune (compteur libre)' },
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
      { kind: 'data', key: 'ref', label: 'Repère, quête, étape de quête ou case de la fiche', source: 'checkTarget', none: 'Aucun (case libre)' },
      { kind: 'text', key: 'label', label: 'Libellé', when: (v) => !v.ref },
      { kind: 'text', key: 'reminder', label: "Rappel d'effet (vide : rappel du repère)", refs: true },
    ],
    defaults: () => ({ ref: null, label: 'Case', reminder: '' }),
  },

  // ---- Chemise ----
  packNumber: {
    type: 'packNumber',
    note: 'Affiche le numéro saisi dans la fiche du pack.',
    label: 'Numéro de pack',
    family: 'Chemise',
    fields: [],
    defaults: () => ({}),
  },
  synopsis: {
    type: 'synopsis',
    note: 'Affiche le synopsis saisi dans la fiche du pack.',
    label: 'Synopsis',
    family: 'Chemise',
    fields: [],
    defaults: () => ({}),
  },
  techSheet: {
    type: 'techSheet',
    note: 'Calculée : nombre de jours, nombre de feuilles de jours, et la règle nouvelle de la fiche du pack.',
    label: 'Fiche technique',
    family: 'Chemise',
    fields: [],
    defaults: () => ({}),
  },
  defeatBox: {
    type: 'defeatBox',
    note: 'Le symbole, le titre et le texte se saisissent dans « Données du pack », rubrique Encarts de défaite.',
    label: 'Encart de défaite',
    family: 'Chemise',
    fields: [{ kind: 'data', key: 'defeat', label: 'Encart déclaré', source: 'defeats', none: 'Choisir un encart' }],
    defaults: () => ({ defeat: '' }),
  },
  nextPack: {
    type: 'nextPack',
    label: 'Annonce du pack suivant',
    family: 'Chemise',
    fields: [
      { kind: 'number', key: 'number', label: 'Numéro du pack suivant', min: 1 },
      { kind: 'text', key: 'title', label: 'Titre du pack suivant' },
      { kind: 'richtext', key: 'text', label: 'Texte' },
    ],
    defaults: () => ({ number: 2, title: 'Titre du pack suivant', text: text('Une accroche pour la suite.') }),
  },
  echoLine: {
    type: 'echoLine',
    note: 'Le sujet et les issues se saisissent dans « Données du pack », rubrique Échos.',
    label: "Ligne d'écho",
    family: 'Chemise',
    fields: [
      { kind: 'data', key: 'echo', label: 'Écho déclaré', source: 'echoes', none: 'Choisir un écho' },
    ],
    defaults: () => ({ echo: '' }),
  },
  sortColumns: {
    type: 'sortColumns',
    label: 'Colonnes de tri',
    family: 'Chemise',
    fields: [
      {
        kind: 'list',
        key: 'columns',
        label: 'Colonnes',
        itemLabel: 'Colonne',
        fields: [
          { kind: 'text', key: 'title', label: 'Titre' },
          { kind: 'richlist', key: 'items', label: 'Éléments', itemLabel: 'Élément' },
        ],
        newItem: () => ({ title: 'Colonne', items: [] }),
      },
    ],
    defaults: () => ({
      columns: [
        { title: 'Tu emportes', items: [] },
        { title: 'Tu vends tout de suite', items: [] },
        { title: 'Tu laisses ici', items: [] },
      ],
    }),
  },
  pocket: {
    type: 'pocket',
    label: 'Pochette',
    family: 'Chemise',
    fields: [
      { kind: 'text', key: 'sheetName', label: 'Nom de la feuille rangée' },
      { kind: 'text', key: 'sheetText', label: 'Texte de la feuille rangée', refs: true },
      { kind: 'text', key: 'title', label: 'Titre sur la poche' },
      { kind: 'text', key: 'text', label: 'Texte sur la poche', multiline: true },
    ],
    defaults: () => ({ sheetName: 'Feuille de quêtes', sheetText: '', title: 'Pochette', text: '' }),
  },
  freeText: {
    type: 'freeText',
    label: 'Zone de texte libre',
    family: 'Rabats',
    fields: [
      { kind: 'text', key: 'placeholder', label: "Texte d'exemple (grisé)" },
      { kind: 'number', key: 'lines', label: 'Hauteur (en lignes)', min: 1, max: 30 },
    ],
    defaults: () => ({ placeholder: '', lines: 3 }),
  },

  // ---- Hub ----
  locationHeader: {
    type: 'locationHeader',
    note: 'Recto : « Lieu N · première visite » et l’encart de défaite du lieu ; verso : « visites courantes ».',
    label: 'En-tête de lieu',
    family: 'Hub',
    fields: [{ kind: 'data', key: 'location', label: 'Lieu', source: 'locations', none: 'Le lieu de la feuille' }],
    defaults: () => ({ location: '' }),
  },
  locationIndex: {
    type: 'locationIndex',
    note: 'Numéro, nom, condition d’accès et renvois Recto et Verso viennent des lieux déclarés.',
    label: 'Index des lieux',
    family: 'Hub',
    fields: [{ kind: 'datalist', key: 'locations', label: 'Lieux listés', source: 'locations', all: 'Aucun coché : tous les lieux' }],
    defaults: () => ({ locations: [] }),
  },
  daySlots: {
    type: 'daySlots',
    label: 'Créneaux du jour',
    family: 'Hub',
    fields: [
      { kind: 'text', key: 'title', label: 'Titre' },
      { kind: 'textlist', key: 'slots', label: 'Créneaux', itemLabel: 'Créneau' },
      { kind: 'text', key: 'instruction', label: 'Consigne de remise à zéro' },
    ],
    defaults: () => ({ title: 'Visites du jour', slots: ['Matin', 'Après-midi'], instruction: 'Décoche les deux à chaque nouveau jour.' }),
  },
  calendar: {
    type: 'calendar',
    note: 'Une ligne par jour, générée depuis les événements déclarés ; la feuille est un renvoi.',
    label: 'Calendrier',
    family: 'Hub',
    fields: [{ kind: 'text', key: 'freeDay', label: 'Effet d’un jour sans événement' }],
    defaults: () => ({ freeDay: 'Journée libre' }),
  },
  expeditionChoice: {
    type: 'expeditionChoice',
    note: 'La première étape propose les expéditions liées, en renvois vers leur pack.',
    label: "Choix d'expédition",
    family: 'Hub',
    fields: [
      { kind: 'datalist', key: 'expeditions', label: 'Expéditions proposées', source: 'expeditions', all: 'Aucune cochée : toutes les expéditions liées' },
      {
        kind: 'list',
        key: 'steps',
        label: 'Étapes',
        itemLabel: 'Étape',
        fields: [
          { kind: 'text', key: 'lead', label: 'Début en gras' },
          { kind: 'richtext', key: 'text', label: 'Suite' },
        ],
        newItem: () => ({ lead: '', text: text('') }),
      },
      { kind: 'richtext', key: 'fallback', label: 'Repli si aucun pack' },
    ],
    defaults: () => ({
      expeditions: [],
      steps: [{ lead: 'Choisis ton expédition', text: text('parmi celles que tu as débloquées :') }],
      fallback: text("Si aucune expédition n'est débloquée, lis le verso de la dernière feuille d'événement."),
    }),
  },
  numberedList: {
    type: 'numberedList',
    label: 'Liste numérotée',
    family: 'Titres et texte',
    fields: [
      {
        kind: 'list',
        key: 'items',
        label: 'Éléments',
        itemLabel: 'Élément',
        fields: [
          { kind: 'text', key: 'lead', label: 'Début en gras (facultatif)' },
          { kind: 'richtext', key: 'text', label: 'Texte' },
        ],
        newItem: () => ({ lead: '', text: text('Élément.') }),
      },
    ],
    defaults: () => ({ items: [{ lead: '', text: text('Élément.') }] }),
  },
  faceLink: {
    type: 'faceLink',
    note: 'Bouton dans la version web ; « → Feuille 7, recto » à l’impression.',
    label: 'Renvoi vers une face',
    family: 'Hub',
    fields: [
      { kind: 'data', key: 'target', label: 'Cible', source: 'faces', none: 'Choisir une face ou un pack' },
      { kind: 'text', key: 'label', label: 'Libellé du bouton (facultatif)', placeholder: 'Retour à la carte' },
    ],
    defaults: () => ({ target: '', label: '' }),
  },
  lockNotice: {
    type: 'lockNotice',
    note: 'Vide : la condition d’accès du lieu de la feuille.',
    label: 'Mention de verrou',
    family: 'Hub',
    fields: [{ kind: 'text', key: 'text', label: 'Condition (facultative)', placeholder: "Verrouillée tant que la feuille E2 n'est pas lue." }],
    defaults: () => ({ text: '' }),
  },

  // ---- Expéditions et retours ----
  tierTable: {
    type: 'tierTable',
    label: 'Table de paliers',
    family: 'Encarts',
    fields: [
      { kind: 'data', key: 'value', label: 'Valeur suivie', source: 'tierValues', none: 'Choisir une piste ou une ressource' },
      { kind: 'text', key: 'label', label: 'Titre de la 1re colonne (vide : nom de la valeur)' },
      { kind: 'text', key: 'header', label: 'Titre de la 2e colonne' },
      {
        kind: 'list',
        key: 'tiers',
        label: 'Paliers',
        itemLabel: 'Palier',
        fields: [
          { kind: 'text', key: 'range', label: 'Palier', placeholder: '0 à 1' },
          { kind: 'richtext', key: 'effect', label: 'Effet' },
        ],
        newItem: () => ({ range: '', effect: text('') }),
      },
    ],
    defaults: () => ({ value: '', label: '', header: 'Effet', tiers: [{ range: '0', effect: text('Effet.') }] }),
  },
  locationChange: {
    type: 'locationChange',
    note: 'Ce composant n’est plus proposé : fais réagir les feuilles de lieu du hub à un écho, ou ajoute une feuille de remplacement, puis supprime-le.',
    label: 'Encart de lieu modifié',
    family: 'Hub',
    fields: [
      { kind: 'text', key: 'title', label: 'Titre' },
      { kind: 'text', key: 'note', label: 'Consigne' },
      {
        kind: 'list',
        key: 'entries',
        label: 'Lieux',
        itemLabel: 'Lieu',
        fields: [
          { kind: 'data', key: 'location', label: 'Lieu du hub', source: 'hubLocations', none: 'Aucun : autre endroit' },
          { kind: 'text', key: 'label', label: 'Nom en gras (vide : nom court du lieu)' },
          { kind: 'text', key: 'condition', label: 'Condition (facultative)', placeholder: 'si au moins 3 otages sont rentrés' },
          { kind: 'richtext', key: 'text', label: 'Texte' },
        ],
        newItem: () => ({ location: '', label: '', condition: '', text: text('') }),
      },
    ],
    defaults: () => ({ title: 'Les lieux qui ont changé', note: 'Lis ces encarts au lieu du verso habituel du lieu.', entries: [] }),
  },

  // ---- Rabat personnage ----
  traitBox: {
    type: 'traitBox',
    note: 'Le joueur y note le trait choisi sur la feuille de création.',
    label: 'Encart de trait',
    family: 'Rabats',
    fields: [{ kind: 'text', key: 'placeholder', label: 'Texte tant que le joueur n’a pas choisi' }],
    defaults: () => ({ placeholder: 'Trait choisi sur la feuille de création :' }),
  },
  gauge: {
    type: 'gauge',
    note: 'La barre se remplit selon la valeur de la ressource liée, rapportée au maximum.',
    label: 'Jauge',
    family: 'Rabats',
    fields: [
      { kind: 'data', key: 'counter', label: 'Compteur lié', source: 'resources', none: 'Choisir une ressource' },
      { kind: 'number', key: 'max', label: 'Maximum', min: 1, max: 99 },
      {
        kind: 'select',
        key: 'color',
        label: 'Couleur',
        options: [
          { value: 'accent', label: 'Rouge (accent)' },
          { value: 'ore', label: 'Bleu (minerai)' },
        ],
      },
    ],
    defaults: () => ({ counter: '', max: 10, color: 'accent' }),
  },
  helpBox: {
    type: 'helpBox',
    label: "Encart d'aide",
    family: 'Rabats',
    fields: [
      { kind: 'richlist', key: 'text', label: 'Texte', itemLabel: 'Ligne' },
      { kind: 'text', key: 'button', label: 'Bouton de renvoi (facultatif)', placeholder: 'Ouvrir la page de défaite' },
    ],
    defaults: () => ({ text: [text('Un rappel de règle.')], button: '' }),
  },
  slot: {
    type: 'slot',
    label: 'Emplacement',
    family: 'Rabats',
    fields: [
      { kind: 'data', key: 'slot', label: 'Emplacement de la fiche du joueur', source: 'playerSlots', none: 'Aucun (emplacement libre)' },
      { kind: 'text', key: 'label', label: "Libellé (vide : nom de l'emplacement)" },
    ],
    defaults: () => ({ slot: '', label: 'Poste' }),
  },
  groupSheet: {
    type: 'groupSheet',
    note: 'Les exemplaires et leurs éléments se déclarent dans « Éléments du joueur ».',
    label: 'Fiche de groupe',
    family: 'Rabats',
    fields: [{ kind: 'data', key: 'group', label: 'Groupe de la fiche du joueur', source: 'playerGroups', none: 'Choisir un groupe' }],
    defaults: () => ({ group: '' }),
  },
};

export const CATALOG = defs as { [T in BlockType]: ComponentDef<T> };

/** What each component is for and how it looks: shown to the author on hover. */
export const DESCRIPTIONS: Record<BlockType, string> = {
  dayHeader: 'Ligne en gras couleur accent, avant le titre : numéro du jour, sous-titre, environnement et encart à lire à 0 PV.',
  pageTitle: 'Grand titre en petites capitales, en haut de la face.',
  lede: "Phrase d'introduction en italique grisé, sous le titre.",
  step: "Paragraphe numéroté (§N) avec un titre. Contient le texte, les choix, tables et combats de l'étape. Le numéro se met à jour tout seul.",
  paragraph: 'Texte courant, avec gras, italique et composants en ligne.',
  list: 'Liste à puces ; chaque élément peut avoir des sous-éléments.',
  illustration: 'Image sur toute la largeur du texte (SVG, PNG ou JPG). Une image trop petite pour l’impression est signalée.',
  turnHint: 'Consigne en bas de face pour retourner la feuille. Toujours le dernier composant de sa face.',
  faceNote: 'Petite mention grisée, par exemple « Face 1 · couverture » ou le rappel sous le titre d’un rabat.',
  choice: 'Liste d’options dont le joueur choisit une seule, chacune avec une case à cocher. Libellé en gras facultatif.',
  resultTable: 'Table de résultats d’un dé : une plage par ligne, et une règle de relance facultative.',
  shop: 'Tableau d’articles et de prix, avec une colonne « Effet » facultative et une note de prix variable ; ou de services avec leur limite d’usage.',
  consequences: 'Encadré en pointillé « ↻ … » : ce que le verso révèle. Contient des paragraphes et des listes.',
  endBanner: 'Bandeau de fin de journée entre deux filets : « ☾ Fin du jour » et une consigne.',
  nightList: 'Actions de la nuit à cocher, avec leur statut et leur effet. Suit toujours un bandeau de fin.',
  cardChoice: 'Cartes côte à côte, titre en petites capitales et description ; le joueur coche celle qu’il choisit.',
  rulesBox: 'Encart de règles : un terme en gras puis son explication, ligne par ligne.',
  track: 'Rangée de cases à cocher (compte à rebours, berceuse…), libre ou liée à une piste déclarée.',
  enemy: 'Bloc de combat : PV en cases (une piste par ennemi d’un groupe), préparation, ton attaque et table d’intention ; peut renvoyer à un ennemi déclaré.',
  sectionTitle: 'Petit titre de rubrique en petites capitales, couleur accent.',
  columnBreak: 'Sur une face en colonnes (rabats), fait passer la suite en haut de la colonne suivante.',
  counter: 'Libellé à gauche, valeur à droite, filet en pointillé. Peut montrer une ressource déclarée.',
  checkbox: 'Case et libellé, avec un rappel d’effet facultatif en petit dessous.',
  packNumber: '« Pack N » en petit, couleur claire, au-dessus du titre de la couverture.',
  synopsis: 'Le synopsis du pack, en corps un peu plus grand, sur une largeur limitée.',
  techSheet: 'Ligne courte : nombre de jours, de feuilles et règle nouvelle, calculée.',
  defeatBox: 'Encadré plein : symbole, titre et texte d’un encart de défaite déclaré.',
  nextPack: 'Bloc sombre qui annonce le pack suivant : numéro, titre et accroche.',
  echoLine: 'Sujet d’un écho à gauche, ses issues à cocher à droite, filet en pointillé.',
  sortColumns: 'Trois cartes côte à côte (ce qu’on emporte, vend, laisse), chacune avec un titre et une liste.',
  pocket: 'Dessin de poche avec une feuille qui dépasse, et un texte sur la poche.',
  freeText: 'Cadre vide que le joueur remplit ; le texte d’exemple est grisé.',
  traitBox: 'Encart du trait choisi par le joueur : fond clair, filet vertical couleur accent.',
  gauge: 'Barre horizontale remplie selon une ressource, rapportée à un maximum.',
  helpBox: 'Court rappel sur fond clair, avec un bouton de renvoi facultatif.',
  slot: 'Poste et ligne à remplir : le joueur y écrit qui l’occupe.',
  groupSheet: 'Un cadre par exemplaire d’un groupe (équipage, aventuriers) : son nom, ou une ligne vide, puis ses éléments.',
  locationHeader: 'Ligne couleur accent : « Lieu N · première visite » ou « visites courantes », et le badge de défaite.',
  locationIndex: 'Une ligne par lieu : case « visité », numéro et nom, condition d’accès, renvois Recto et Verso.',
  daySlots: 'Titre, cases nommées (Matin, Après-midi) et consigne de remise à zéro.',
  calendar: 'Tableau Jour · À lire avant la première visite · Effet, généré depuis les événements.',
  expeditionChoice: 'Liste numérotée d’étapes ; la première propose les expéditions ; consigne de repli.',
  numberedList: 'Liste 1, 2, 3 ; le début de chaque élément peut être en gras.',
  faceLink: 'Bouton vers une face ou un pack ; « → Feuille 7, recto » à l’impression.',
  lockNotice: 'Bandeau grisé encadré en tête de face : la condition d’accès du lieu.',
  tierTable: 'Tableau à deux colonnes : le palier en gras, puis son effet, selon une piste ou une ressource.',
  locationChange: 'Encart « Les lieux qui ont changé » : une entrée par lieu du hub, son nom en gras.',
};

export const FAMILIES: Family[] = ['Titres et texte', 'Blocs de jeu', 'Encarts', 'Combat', 'Fin de journée', 'Hub', 'Chemise', 'Rabats'];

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
export const EFFECT_TYPES: BlockType[] = ['step', 'choice', 'consequences', 'nightList', 'enemy'];
