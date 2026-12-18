/**
 * The pack's data model, saved as JSON next to its images.
 *
 * The model holds content only: no layout, no style. Step numbers and folios
 * are not stored; they are computed from the order of sheets, faces and blocks.
 */

// ---- Rich text ----

export type Mark = 'bold' | 'italic';

/** What a Mot-clé or a Case à cocher points to in the pack data. */
export type DataRefKind = 'landmark' | 'quest' | 'questStep';
export interface DataRef {
  kind: DataRefKind;
  id: string;
}

/**
 * Inline content: text runs and inline components. Independent of the text
 * editor. Components that point to pack data store an id; their text is
 * read from the data when rendered, so a rename shows everywhere.
 */
export type Inline =
  | { type: 'text'; text: string; marks?: Mark[] }
  /** Mot-clé: `label` is the text of a free keyword, and the fallback when the target is gone. */
  | { type: 'keyword'; label: string; ref?: DataRef }
  | { type: 'test'; stat: string; nd: number }
  /** Badge d'environnement. */
  | { type: 'env'; ref: string }
  /** Badge de défaite: « 0 PV : encart ◆ ». */
  | { type: 'defeat'; symbol: DefeatSymbol }
  /** Symbole d'encart. */
  | { type: 'symbol'; symbol: DefeatSymbol }
  /** Renvoi d'étape: « §N », N read from the step's position. */
  | { type: 'stepRef'; ref: string };

/** One paragraph of rich text. */
export type RichText = Inline[];

// ---- Blocks (placed components) ----

export const DEFEAT_SYMBOLS = ['●', '◆', '▲', '■'] as const;
export type DefeatSymbol = (typeof DEFEAT_SYMBOLS)[number];

export const NIGHT_STATUSES = ['mandatory', 'optional', 'either'] as const;
export type NightStatus = (typeof NIGHT_STATUSES)[number];

export interface ChoiceOption {
  label: string;
  text: RichText;
}

export interface ShopItem {
  name: string;
  detail: string;
  price: string;
}

export interface ResultRow {
  range: string;
  text: RichText;
}

export interface CardItem {
  title: string;
  text: RichText;
}

export interface RuleLine {
  /** Bold term; empty for a line written entirely in the text. */
  term: RichText;
  text: RichText;
}

export interface NightRow {
  action: string;
  status: NightStatus;
  effect: string;
  /** Row of the linked quest, shown under « Si quête de … : ». */
  quest: boolean;
}

/** Parameters of each block type. */
export interface BlockParams {
  dayHeader: {
    day: number;
    subtitle: string;
    /** Environment of the pack data, or '' for none. */
    environment: string;
    defeatSymbol: DefeatSymbol;
  };
  pageTitle: { text: string };
  lede: { text: RichText };
  step: { title: string };
  paragraph: { text: RichText };
  list: { items: RichText[] };
  illustration: { image: string; alt: string };
  turnHint: { text: RichText };
  faceNote: { text: string };
  choice: { prompt: RichText; options: ChoiceOption[]; passOption: RichText };
  resultTable: { die: string; rows: ResultRow[]; reroll: RichText };
  shop: { items: ShopItem[] };
  consequences: { title: string };
  endBanner: { title: string; instruction: string };
  /** `common`: starts with the pack's common night rows. */
  nightList: { common: boolean; questTitle: string; rows: NightRow[] };
  cardChoice: { cards: CardItem[] };
  rulesBox: { rules: RuleLine[] };
  /** Piste de cases. Linked to a track of the pack data, or free (label, boxes, style). */
  track: { track: string; label: string; boxes: number; countdown: boolean };
  /** Bloc ennemi. Side tracks are its children (Piste de cases). */
  enemy: {
    name: string;
    hp: number;
    preparation: RichText[];
    attack: RichText;
    intentDie: string;
    /** Shown after « Son intention », e.g. « à lancer après ton attaque ». */
    intentNote: string;
    intents: ResultRow[];
  };
  sectionTitle: { text: string };
  /** Compteur. Linked to a resource of the pack data, or free. */
  counter: { resource: string; label: string; start: number | null; max: number | null };
  /** Case à cocher. Linked to a landmark, quest or quest step, or free. */
  checkbox: { ref: DataRef | null; label: string; reminder: string };
}

export type BlockType = keyof BlockParams;

export interface BlockOf<T extends BlockType> {
  id: string;
  type: T;
  params: BlockParams[T];
  /** What the block gives, consumes or requires (steps, consequences, night lists). */
  effects?: Effect[];
  /** Child blocks, for container components only. */
  children?: Block[];
}

export type Block = { [T in BlockType]: BlockOf<T> }[BlockType];

// ---- Effects of steps ----

export const EFFECT_VERBS = ['gives', 'consumes', 'requires', 'givesMaybeRemoves'] as const;
export type EffectVerb = (typeof EFFECT_VERBS)[number];

export type EffectTargetKind = 'landmark' | 'resource' | 'track' | 'questStep' | 'echo';

export interface Effect {
  verb: EffectVerb;
  target: { kind: EffectTargetKind; id: string; /** Echo outcome. */ outcome?: string };
  /** Number or range (« +2 à +4 »); optional for a landmark. */
  quantity: string;
  certainty: 'always' | 'possible';
}

// ---- Pack data ----

export interface Landmark {
  id: string;
  name: string;
  reminder: string;
  /** Can be unticked later in the pack. */
  removable: boolean;
}

export interface QuestStep {
  id: string;
  name: string;
}

export interface Quest {
  id: string;
  name: string;
  main: boolean;
  steps: QuestStep[];
}

export interface TrackData {
  id: string;
  name: string;
  boxes: number;
  countdown: boolean;
}

export interface Resource {
  id: string;
  name: string;
  start: number;
  /** Resale price, free text (« 3 or »). */
  resale: string;
}

export interface Environment {
  id: string;
  name: string;
  icon: string;
  rule: string;
}

export interface DefeatBox {
  id: string;
  symbol: DefeatSymbol;
  title: string;
  text: RichText[];
}

export interface Echo {
  id: string;
  subject: string;
  outcomes: string[];
}

export interface PackData {
  landmarks: Landmark[];
  quests: Quest[];
  tracks: TrackData[];
  resources: Resource[];
  environments: Environment[];
  defeats: DefeatBox[];
  echoes: Echo[];
}

// ---- Pack structure ----

export type TemplateId = 'single' | 'double' | 'questFlap';

/** What a sheet is for; decides which components its faces accept. */
export type SheetRole = 'day' | 'creation' | 'questFlap';

export interface Face {
  id: string;
  blocks: Block[];
}

export interface Sheet {
  id: string;
  template: TemplateId;
  role: SheetRole;
  /** Days covered by the sheet, e.g. [2, 3, 4]. */
  days: number[];
  /** 2 faces for a single sheet, 4 for a double sheet. */
  faces: Face[];
}

export interface Pack {
  id: string;
  number: number;
  title: string;
  synopsis: string;
  newRule: string;
  /** Number of the first step of the pack (§0 in Creuxval, on the creation sheet). */
  firstStepNumber: number;
  /** Night rows printed at the top of every night list that asks for them. */
  nightRows: NightRow[];
  data: PackData;
  sheets: Sheet[];
  /** Rabat quêtes: one face, specific to the pack. */
  questFlap: Sheet;
}
