/**
 * The pack's data model, saved as JSON next to its images.
 *
 * The model holds content only: no layout, no style. Step numbers and folios
 * are not stored; they are computed from the order of sheets, faces and blocks.
 */

// ---- Rich text ----

export type Mark = 'bold' | 'italic';

/** What a Mot-clé or a Case à cocher points to in the pack data; `element`: a box of the character sheet. */
export type DataRefKind = 'landmark' | 'quest' | 'questStep' | 'element';
export interface DataRef {
  kind: DataRefKind;
  id: string;
  /** Another pack of the campaign (its id), when the target is declared there; absent: this pack. */
  pack?: string;
}

/**
 * Inline content: text runs and inline components. Independent of the text
 * editor. Components that point to pack data store an id; their text is
 * read from the data when rendered, so a rename shows everywhere.
 */
export type Inline =
  | { type: 'text'; text: string; marks?: Mark[] }
  /**
   * Mot-clé: `label` is the text of a free keyword, and the fallback when the
   * target is gone. A keyword pointing to another pack (`ref.pack`) keeps that
   * pack's short title in `origin`, shown when the pack is absent.
   */
  | { type: 'keyword'; label: string; ref?: DataRef; origin?: string }
  /** Balise de test: `stat` is the id of the player element that gives the bonus (with its aim, for an element of a group). */
  | { type: 'test'; stat: string; nd: number }
  /** Badge d'environnement. */
  | { type: 'env'; ref: string }
  /** Badge de défaite: « 0 PV : encart ◆ ». */
  | { type: 'defeat'; symbol: DefeatSymbol }
  /** Symbole d'encart. */
  | { type: 'symbol'; symbol: DefeatSymbol }
  /** Renvoi d'étape: « §N », N read from the step's position. */
  | { type: 'stepRef'; ref: string }
  /** Renvoi de jour: the number of the day, read from its En-tête de jour (`ref`). */
  | { type: 'dayRef'; ref: string }
  /**
   * Renvoi d'écho: « Sujet : issue (Titre du pack) ». `ref` points to an echo
   * of this pack (its subject is then read from the data and `pack` is left
   * empty), or, with `packId`, to an echo of another pack of the campaign
   * (subject and title are then read from that pack, and kept here for when
   * it is absent). An echo of a published pack keeps its subject and pack title.
   */
  | { type: 'echoRef'; subject: string; outcome: string; pack: string; ref?: string; packId?: string };

/** One paragraph of rich text. */
export type RichText = Inline[];

// ---- Blocks (placed components) ----

/**
 * Symbols offered for the encarts de défaite (Creuxval uses the first four,
 * the expeditions ◌ ✕ ◐). The symbol is free: the author may type another.
 */
export const DEFEAT_SYMBOLS = ['●', '◆', '▲', '■', '◌', '✕', '◐', '◑', '○', '□', '△', '▼', '★', '✦', '♦', '✚'] as const;
export type DefeatSymbol = string;

export const NIGHT_STATUSES = ['mandatory', 'optional', 'either'] as const;
export type NightStatus = (typeof NIGHT_STATUSES)[number];

/** An option that leads to a fight, always or on the success or failure of its test. */
export interface FightLink {
  enemy: string;
  condition?: Extract<EffectCondition, { stat: string }>;
}

export interface ChoiceOption {
  label: string;
  text: RichText;
  /** What the option does when the player picks it, declared: exclusive of the other options' effects. */
  effects?: Effect[];
  /** The fights the option leads to: a Bloc ennemi named by an option is fought only when the player picks it. */
  fights?: FightLink[];
  /** Proposals of the editor the author set aside (see `Block.dismissed`). */
  dismissed?: string[];
}

export interface ShopItem {
  name: string;
  detail: string;
  price: string;
  /** Colonne « Effet » (shown when an item has one) or effect of a service. */
  effect?: string;
  /** Resource of the pack data the item gives: the shop generates that effect. */
  resource?: string;
  /** Services: how often it can be bought. */
  limit?: ServiceLimit;
}

export const SERVICE_LIMITS = ['', 'visit', 'day', 'stay'] as const;
export type ServiceLimit = (typeof SERVICE_LIMITS)[number];

export interface TierRow {
  range: string;
  effect: RichText;
}

/** Entry of an Encart de lieu modifié. */
export interface LocationChangeEntry {
  /** Location of the hub, « @<hub pack>/<location id> »; '' for a place that is not a declared location. */
  location: string;
  /** Name in bold; '' : the location's short name. */
  label: string;
  /** Optional condition, written before the text (« si au moins 3 otages sont rentrés »). */
  condition: string;
  text: RichText;
}

/** Item of a Liste numérotée (and step of a Choix d'expédition): optional bold start, then the text. */
export interface NumberedItem {
  lead: string;
  text: RichText;
}

export interface ResultRow {
  range: string;
  text: RichText;
  /** Intention of a Bloc ennemi with a die range: what it does, declared (the text stays free). */
  effect?: IntentEffect;
  /** Named state of a Bloc ennemi (« Rage »): when it applies and what it adds, declared. */
  state?: StateEffect;
}

/** What an enemy's intention does: PV the player loses, PV the enemy regains, modifier of the player's next attack. */
export interface IntentEffect {
  damage: number;
  heal: number;
  nextAttack: number;
}

/** A named state of an enemy: at `hpAtMost` PV or less, its attacks inflict `bonusDamage` more. */
export interface StateEffect {
  hpAtMost: number;
  bonusDamage: number;
}

/**
 * The fight of a Bloc ennemi, declared in its « Effets » tab: the printed
 * text stays free, this is what the checks and the balance page use.
 */
export interface EnemyCombat {
  /** Player element of the attack (its id): 2d6 + its bonus. */
  stat: string;
  /** Player element that loses what the enemy inflicts (its id); absent: the first gauge that means defeat at 0. */
  life?: string;
  /** Total the attack must reach. */
  threshold: number;
  /** Damage of a hit. */
  damage: number;
  /** « Avec Point faible, il suffit de ≥ 7 et tu infliges +1 dégât »: a landmark of the pack data. */
  variant: { landmark: string; threshold: number | null; bonusDamage: number } | null;
  /** « Si tu n'as pas Nid alerté, coche 2 cases d'office »: boxes ticked before the fight, when the player has (or lacks) a landmark. */
  preparation: { landmark: string; ifMissing: boolean; boxes: number } | null;
  /** The author's warning: this declaration does not fully describe the fight (a rule it cannot express). */
  approximate?: boolean;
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

/** Item of a Liste, with optional sub-items (one level, as in §18). */
export interface ListItem {
  text: RichText;
  sub: RichText[];
}

export interface SortColumn {
  title: string;
  items: RichText[];
}

export interface NightRow {
  action: string;
  status: NightStatus;
  effect: string;
  /** Row of the linked quest, shown under « Si quête de … : ». */
  quest: boolean;
  /** Row of the titled group, shown under the list's free subtitle (« Où dors-tu ? »). */
  group?: boolean;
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
  list: { items: ListItem[] };
  illustration: { image: string; alt: string };
  turnHint: { text: RichText };
  faceNote: { text: string };
  choice: { prompt: RichText; options: ChoiceOption[]; passOption: RichText };
  resultTable: { die: string; rows: ResultRow[]; reroll: RichText };
  /**
   * Boutique: articles, or services (price, effect, limit of use). `priceNote`:
   * variable price, printed under the table (« +1 or si…, −1 or le jour de la foire »).
   */
  shop: { items: ShopItem[]; variant?: 'items' | 'services'; priceNote?: string };
  consequences: { title: string };
  endBanner: { title: string; instruction: string };
  /** `common`: starts with the pack's common night rows. */
  nightList: { common: boolean; questTitle: string; rows: NightRow[]; groupTitle?: string };
  cardChoice: { cards: CardItem[] };
  rulesBox: { rules: RuleLine[] };
  /** Piste de cases. Linked to a track of the pack data, or free (label, boxes, style). */
  track: {
    track: string;
    label: string;
    boxes: number;
    countdown: boolean;
  };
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
    /** The fight, declared (« Effets » tab); null until declared. */
    combat: EnemyCombat | null;
    /** The player may avoid the fight (« Sinon, combats-le »); without object when options lead to it (see FightLink). */
    avoidable?: boolean;
    /** Renvoi to an enemy of the pack data: its card (name, PV, attack, intents) comes from there. */
    enemy?: string;
    /** Group: number of enemies (one PV track each), more under a condition (« 2, ou 3 avec Camp alerté »). */
    count?: number;
    countMax?: number;
    countCondition?: string;
    /** Under the PV of a group: « Une intention par Salé debout. » */
    groupNote?: string;
    /** Short reminder of a declared enemy: its name and PV, « même carte qu'au jour 2 ». */
    compact?: boolean;
  };
  sectionTitle: { text: string };
  /** Saut de colonne: what follows starts at the top of the next column (faces in columns: the flaps). */
  columnBreak: Record<string, never>;
  /** Compteur. Linked to a resource of the pack data, or free. */
  counter: { resource: string; label: string; start: number | null; max: number | null };
  /** Case à cocher. Linked to a landmark, quest or quest step, or free. */
  checkbox: { ref: DataRef | null; label: string; reminder: string };

  // ---- Chemise (folder) ----
  /** Numéro de pack: reads the pack sheet. */
  packNumber: Record<string, never>;
  /** Synopsis: reads the pack sheet. */
  synopsis: Record<string, never>;
  /** Fiche technique: computed (days, day sheets) and the new rule of the pack sheet. */
  techSheet: Record<string, never>;
  /** Encart de défaite: one of the pack data. */
  defeatBox: { defeat: string };
  /** Annonce du pack suivant. */
  nextPack: { number: number; title: string; text: RichText };
  /**
   * Ligne d'écho: one echo of the pack data, or (variant « état », on the
   * back of a hub's chemise) one state of the hub, ticked as the returns go.
   */
  echoLine: { echo: string };
  /** Colonnes de tri. */
  sortColumns: { columns: SortColumn[] };
  /** Pochette: the stored sheet's name and text, then the text on the pocket. */
  pocket: { sheetName: string; sheetText: string; title: string; text: string };
  /** Zone de texte libre: empty frame; the example text is shown greyed. */
  freeText: { placeholder: string; lines: number; };

  // ---- Hub (lot 8) ----
  /** En-tête de lieu: « Lieu N · première visite » on the recto, « visites courantes » on the verso. '' : the location of the sheet. */
  locationHeader: { location: string };
  /** Index des lieux: one row per location (all when the list is empty). */
  locationIndex: { locations: string[] };
  /** Créneaux du jour: title, named boxes, reset instruction. */
  daySlots: { title: string; slots: string[]; instruction: string };
  /** Calendrier: rows generated from the events; `freeDay` is the effect of a day without event. */
  calendar: { freeDay: string };
  /** Choix d'expédition: numbered steps, the first offers the expeditions (all when the list is empty). */
  expeditionChoice: { expeditions: string[]; steps: NumberedItem[]; fallback: RichText };
  /** Liste numérotée. */
  numberedList: { items: NumberedItem[] };
  /**
   * Renvoi vers une face. `target`: « face:<sheet id>:<face index> » or
   * « pack:<pack id> ». A button on screen, « → Feuille 7, recto » in print.
   */
  faceLink: { target: string; label: string };
  /** Mention de verrou: '' takes the access condition of the sheet's location. */
  lockNotice: { text: string };

  // ---- Expéditions et retours (lot 9) ----
  /**
   * Table de paliers: a tracked value (a track or a resource of the pack
   * data) and what each tier of it does. `label`: header of the first
   * column ('' : the value's name); `header`: of the second.
   */
  tierTable: { value: string; label: string; header: string; tiers: TierRow[] };
  /** Encart de lieu modifié: the hub's locations as a return changes them. */
  locationChange: { title: string; note: string; entries: LocationChangeEntry[] };

  // ---- Rabat personnage ----
  /** Encart de trait: filled by the player's choice; `placeholder` until then. */
  traitBox: { placeholder: string };
  /** Jauge: bar filled according to a counter of the same face. */
  gauge: { counter: string; max: number; color: 'accent' | 'ore' };
  /** Encart d'aide: short text, optional button sending to a face. */
  helpBox: { text: RichText[]; button: string };
  /** Emplacement: a post and the line where the player writes who holds it. */
  slot: { slot: string; label: string };
  /** Fiche de groupe: a frame per copy of a group. */
  groupSheet: { group: string };
}

export type BlockType = keyof BlockParams;

export interface BlockOf<T extends BlockType> {
  id: string;
  type: T;
  params: BlockParams[T];
  /** What the block gives, consumes or requires (steps, consequences, night lists). */
  effects?: Effect[];
  /** Differences between the text and the effects that the author left as they are: the editor no longer shows them (see effectText.ts). */
  dismissed?: string[];
  /** Child blocks, for container components only. */
  children?: Block[];
}

export type Block = { [T in BlockType]: BlockOf<T> }[BlockType];

// ---- Effects of steps ----

export const EFFECT_VERBS = ['gives', 'consumes', 'requires', 'givesMaybeRemoves'] as const;
export type EffectVerb = (typeof EFFECT_VERBS)[number];

export type EffectTargetKind = 'landmark' | 'resource' | 'track' | 'questStep' | 'echo';

/**
 * When a possible effect happens: on the success or the failure of a test
 * of its step (a Balise de test, named by characteristic and ND), or when
 * the player wins or loses the fight of a Bloc ennemi of its step.
 */
export type EffectCondition =
  | { kind: 'testSuccess' | 'testFailure'; stat: string; nd: number }
  | { kind: 'combatWin' | 'combatLoss'; enemy: string };

export interface Effect {
  verb: EffectVerb;
  target: {
    kind: EffectTargetKind;
    id: string;
    /** Echo outcome. */
    outcome?: string;
    /** Another pack of the campaign (its id), when the element is declared there. */
    pack?: string;
  };
  /** Number or range (« +2 à +4 »); optional for a landmark. */
  quantity: string;
  /** An effect with a condition is « possible ». */
  certainty: 'always' | 'possible';
  condition?: EffectCondition;
  /** The author's warning: this effect does not fully describe what happens. Shown wherever it is used in a computation. */
  approximate?: boolean;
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
  /** One box per day of the pack, numbered (« Jours »): `boxes` is then unused. */
  perDay?: boolean;
}

export interface Resource {
  id: string;
  name: string;
  start: number;
  /** Resale price, free text (« 3 or »). */
  resale: string;
  /** An object (Pioche, Lanterne) rather than a resource: listed with the objects on the step map. */
  object?: boolean;
  /** Shared with the expeditions that depend on this pack: their quest flaps show it, with the same value. */
  shared?: boolean;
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

/** Lieu of a hub: its sheet is read in any order, recto at the first visit, verso at the next ones. */
export interface Location {
  id: string;
  /** Number on the map and in the index (« Lieu 1 »). */
  number: number;
  name: string;
  /** Encart de défaite read at 0 PV in this place. */
  defeatSymbol: DefeatSymbol;
  /** Optional access condition: from a day (« dès le jour 4 ») or after an event (« après E2 »). */
  lockKind: '' | 'day' | 'event';
  lockDay: number;
  /** Id of an event of the pack data. */
  lockEvent: string;
  /** Name in the Index des lieux, if shorter (« Les Vasières »). */
  shortName?: string;
}

/** Dated event of a hub: its sheet is read that day before the first visit, its verso the next morning. */
export interface HubEvent {
  id: string;
  day: number;
  /** Short code of its sheet: « A », « E1 ». */
  code: string;
  name: string;
  /** Effect summed up in the calendar: « Débloque l'expédition 1 ». */
  summary: string;
}

/** Enemy declared once; Blocs ennemis will point to it (lot 9). */
export interface EnemyData {
  id: string;
  name: string;
  hp: number;
  preparation: RichText[];
  attack: RichText;
  intentDie: string;
  intentNote: string;
  intents: ResultRow[];
}

/** Expedition that starts from a hub: the pack it is, the day it is unlocked, the reward shown. */
export interface LinkedExpedition {
  id: string;
  /** Id of the expedition's pack in the campaign. */
  pack: string;
  /** Its title, kept for when it is absent. */
  title: string;
  day: number;
  reward: string;
}

export type PlayerElementKind = 'value' | 'gauge' | 'boxes' | 'check' | 'group' | 'slot';

/** One copy of a group (« exemplaire »): Mara, Oslo; without a name, a recruit the player names. */
export interface GroupCopy {
  id: string;
  name: string;
  /** Values at the start that differ from those of the group's elements, by element id. */
  starts: Record<string, number>;
}

/** From this value on, the element gives this bonus. */
export interface BonusTier {
  from: number;
  bonus: number;
}

/**
 * Élément du joueur: one thing the character sheet of the campaign keeps.
 * Its settings are flat; which ones count depends on its kind (see
 * PLAYER_FIELDS).
 */
export interface PlayerElement {
  id: string;
  kind: PlayerElementKind;
  name: string;
  /** How the texts write it: « ration, rations », then its other names. Empty: from its name. */
  words: string;
  /** Value at the start; for a row of boxes, the boxes ticked at the start; for a box, 0 or 1. */
  start: number;
  /** Highest value, for a value or a gauge. */
  max: number | null;
  /** Gauge: the element that gives its maximum (« PV max »), in place of `max`. */
  maxOf: string;
  /** Gauge: what 0 means. */
  atZero: 'none' | 'defeat';
  /** Gauge: the element that loses each point above the maximum; empty: the excess is lost. */
  overflow: string;
  /** Row of boxes. */
  boxes: number;
  /** Row of boxes: its value is the number of ticked boxes (a skill), or of free ones (soldiers left). */
  counts: 'ticked' | 'free';
  /** May be named by a test or an attack. */
  test: boolean;
  /** Bonus given to the tests by tiers; empty: the value itself. */
  tiers: BonusTier[];
  /** An object rather than a resource: listed with the objects on the step map. */
  object: boolean;
  /** Prices are paid with it. */
  money: boolean;
  /** Box: reminder printed under its name. */
  reminder: string;
  /** On the step map: its quantities, a mark, or nothing. */
  map: 'quantity' | 'mark' | 'none';
  /** Group: the elements of each copy (no group nor slot among them). */
  members?: PlayerElement[];
  /** Group: its copies. */
  copies?: GroupCopy[];
  /** Slot: the group whose copies take it; empty: a free name. */
  group?: string;
  /** Slot: the copy that holds it at the start; empty: nobody. */
  holder?: string;
  /** Used by this pack, but not declared by the open game. */
  absent?: boolean;
  /** Element of a group, as findElement gives it for one copy: never in a file. */
  aim?: Aim;
}

/** What an id such as « game:tir#<who> » stands for (see player.ts). */
export interface Aim {
  group: PlayerElement;
  /** The element as the group declares it. */
  member: PlayerElement;
  /** A copy, a slot, or one of AIMS. */
  who: string;
  /** Copy its values are read from. */
  copy?: GroupCopy;
}

/** Words the editor prints by itself (see universe.ts). */
export interface Words {
  pack: string;
  hub: string;
  expedition: string;
  day: string;
  /** With its article: « la ville ». */
  town: string;
  /** Technical sheet of a new hub. */
  setting: string;
  place: string;
  /** « la feuille du », before the place a replacement sheet is for. */
  placeSheet: string;
  firstVisit: string;
  nextVisits: string;
  beforeVisit: string;
  defeat: string;
  character: string;
  quests: string;
  test: string;
  threshold: string;
  attack: string;
  intent: string;
  enemyLife: string;
}

/** Logo of a universe: it lives in the game file, and goes where that goes. */
export interface Logo {
  /** Data URL (PNG, JPEG or SVG). */
  image: string;
  /** Size in pixels, or in the units of the drawing: its proportions are known before it loads. */
  width: number;
  height: number;
}

/** Look of the faces, over the charter: colours (#rrggbb), a pair of fonts, shapes. What is absent is as in Creuxval, so that its file stays the same. */
export interface Look {
  colors: Record<'paper' | 'ink' | 'mute' | 'acc' | 'ore' | 'card' | 'line' | 'chem' | 'pocket' | 'cover' | 'coverInk' | 'coverMute' | 'coverAcc', string>;
  font: 'alegreya' | 'barlow' | 'old' | 'typewriter' | 'round';
  /** Corners of the frames; absent: rounded. */
  frames?: 'square' | 'cut';
  /** Boxes to tick; absent: rounded squares. */
  boxes?: 'square' | 'round';
  logo?: Logo;
}

/** Univers: what the packs that share one character have in common, besides the character. */
export interface Universe {
  id: string;
  name: string;
  words: Words;
  look: Look;
  /** Night rows a new pack starts with. */
  nightRows: NightRow[];
  /** How it was made: from nothing, or from another universe. Unknown for those made before lot 13. */
  origin?: UniverseOrigin;
  /** « Garder tel quel »: what the author set aside in the list « À adapter » (see adapt.ts). */
  kept?: string[];
}

export type UniverseOrigin =
  | { kind: 'blank' }
  /** `texts`: those of the common sheets and of the night, as they were copied; `elements`: how its sheet was named. */
  | { kind: 'copy'; name: string; texts: string[]; elements: Pick<PlayerElement, 'name' | 'words' | 'test'>[] };

export interface PackData {
  /** The universe: a copy of the game's; its file keeps only what tells it from Creuxval's. */
  universe: Universe;
  /** The character sheet's elements: a copy of the game's, not saved with the pack (its file keeps those it uses). */
  player: PlayerElement[];
  landmarks: Landmark[];
  quests: Quest[];
  tracks: TrackData[];
  resources: Resource[];
  environments: Environment[];
  defeats: DefeatBox[];
  echoes: Echo[];
  locations: Location[];
  events: HubEvent[];
  enemies: EnemyData[];
  /** Expeditions of a hub (« Expédition liée »). */
  expeditions: LinkedExpedition[];
}

// ---- Pack structure ----

export type TemplateId = 'single' | 'double' | 'folder' | 'hubFolder' | 'questFlap' | 'characterFlap';

/**
 * Type of a pack, chosen when it is created: it decides the sheet roles
 * offered and the role of face 3 of the chemise.
 */
export const PACK_TYPES = ['linear', 'hub', 'expedition'] as const;
export type PackType = (typeof PACK_TYPES)[number];

/**
 * What a sheet is for; decides which components its faces accept.
 * reference: consulted at any time (rules, map, calendar), not played.
 * location: a place of a hub, recto at the first visit, verso at the next.
 * event: a dated event of a hub, recto that day, verso the next morning.
 * return: belongs to an expedition, played back in the hub.
 * replacement: belongs to an expedition, takes the place of a location sheet of its hub.
 */
export type SheetRole = 'day' | 'creation' | 'reference' | 'location' | 'event' | 'return' | 'replacement' | 'folder' | 'questFlap' | 'characterFlap';

export interface Face {
  id: string;
  blocks: Block[];
}

/** When a replacement sheet takes its place: an echo of the pack, or of another one (`pack`), has this outcome. */
export interface ReplacementCondition {
  pack?: string;
  id: string;
  outcome: string;
  /** Subject of the echo, kept for when its pack is absent. */
  subject: string;
}

export interface Sheet {
  id: string;
  template: TemplateId;
  role: SheetRole;
  /** Days covered by the sheet, e.g. [2, 3, 4]. */
  days: number[];
  /** Location or event of the pack data the sheet is for (location and event sheets); location of the hub (replacement sheets). */
  item?: string;
  /** Replacement sheets: the hub's location, kept for when the hub is absent (without its lock: it has been open). */
  location?: Location;
  /** Replacement sheets: without it, the sheet is replaced at every return. */
  condition?: ReplacementCondition;
  /** Name shown in the tree (reference and return sheets): « La carte ». */
  name?: string;
  /** 2 faces for a single sheet, 4 for a double sheet. */
  faces: Face[];
}

/** A pack of the campaign another pack points to; `title` is kept for when it is absent. */
export interface PackLink {
  pack: string;
  title: string;
  /** Short title of the pack (« Salicorne »): « Retour à Salicorne ». */
  shortTitle?: string;
}

/**
 * Dependencies between the packs of a campaign: an expedition declares the
 * hub it starts from. A hub declares its expeditions, with the day that
 * unlocks each, in its pack data (« Expédition liée »).
 */
export interface PackLinks {
  hub: PackLink | null;
}

export interface Pack {
  /** Stable id: the other packs of the campaign refer to the pack by it. */
  id: string;
  /** Page format of the pack (id of a format in config/formats.ts). */
  format: string;
  /** Linéaire, hub or expédition. */
  type: PackType;
  /** Hub only: what kind of place it is, in the technical sheet (« ville semi-ouverte »). */
  setting: string;
  number: number;
  title: string;
  /** Short title, added after a reference from another pack: « Contact au port (Salicorne) ». Empty: the title. */
  shortTitle: string;
  synopsis: string;
  newRule: string;
  /** Packs this one depends on, and those that depend on it. */
  links: PackLinks;
  /** Number of the first step of the pack (§0 in Creuxval, on the creation sheet). */
  firstStepNumber: number;
  /** Night rows printed at the top of every night list that asks for them. */
  nightRows: NightRow[];
  data: PackData;
  sheets: Sheet[];
  /** Chemise: 4 faces with a fixed role (cover, defeat, review, back). */
  folder: Sheet;
  /** Rabat quêtes: one face, specific to the pack. */
  questFlap: Sheet;
  /**
   * Rabat personnage: common to every pack. It is held here while editing so
   * that it is shown and edited like any sheet, but it is not saved in the
   * pack file: it lives in the game file (see game.ts).
   */
  characterFlap: Sheet;
  /** Feuille de création: common to every pack too, held and saved the same way. */
  creationSheet: Sheet;
}
