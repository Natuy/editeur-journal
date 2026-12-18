/**
 * The pack's data model, saved as JSON next to its images.
 *
 * The model holds content only: no layout, no style. Step numbers and folios
 * are not stored; they are computed from the order of sheets, faces and blocks.
 */

// ---- Rich text ----

export type Mark = 'bold' | 'italic';

/** Inline content: text runs and inline components. Independent of the text editor. */
export type Inline =
  | { type: 'text'; text: string; marks?: Mark[] }
  | { type: 'keyword'; label: string }
  | { type: 'test'; stat: string; nd: number };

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
    environmentIcon: string;
    environmentName: string;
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
  nightList: { questTitle: string; rows: NightRow[] };
}

export type BlockType = keyof BlockParams;

export interface BlockOf<T extends BlockType> {
  id: string;
  type: T;
  params: BlockParams[T];
  /** Child blocks, for container components only. */
  children?: Block[];
}

export type Block = { [T in BlockType]: BlockOf<T> }[BlockType];

// ---- Pack structure ----

export type TemplateId = 'single' | 'double';

/** What a sheet is for; decides which components its faces accept. */
export type SheetRole = 'day' | 'creation';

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
  sheets: Sheet[];
}
