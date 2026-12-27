/**
 * Universe (univers): the packs that share one character. It is the game file,
 * told apart from the others by an id and a name. This module holds what
 * the universe adds to the player elements: the words the editor prints by itself, the look
 * of the faces and the night rows a new pack starts with. Those of
 * Creuxval are the defaults: a pack that names no universe belongs to it.
 */
import { LOGO } from '../config/formats';
import type { Logo, Look, NightRow, PackData, Universe, UniverseOrigin, Words } from './types';

/** Id of the first universe: that of every pack and game made before universes. */
export const CREUXVAL = 'creuxval';

export const DEFAULT_WORDS: Words = {
  pack: 'Pack',
  hub: 'hub',
  expedition: 'Expédition',
  day: 'Jour',
  town: 'la ville',
  setting: 'ville semi-ouverte',
  place: 'Lieu',
  placeSheet: 'la feuille du',
  firstVisit: 'première visite',
  nextVisits: 'visites courantes',
  beforeVisit: 'À lire avant la première visite',
  defeat: '0 PV : encart',
  character: 'Personnage',
  quests: 'Quêtes',
  test: 'Test',
  threshold: 'ND',
  attack: 'Ton attaque',
  intent: 'Son intention',
  enemyLife: 'PV',
};

/** How the panel presents the words: grouped, each with where it is printed. */
export const WORD_GROUPS: { title: string; words: { key: keyof Words; label: string; where: string }[] }[] = [
  {
    title: 'Le décor',
    words: [
      { key: 'day', label: 'Un jour', where: 'En-têtes, calendrier, fiche technique : « Jour 3 », « 7 jours ». Un nom masculin, au singulier (« Cycle »).' },
      { key: 'town', label: 'Le hub, avec son article', where: 'Feuille de retour, chemise du hub : « Quand tu quittes la ville pour de bon ».' },
      { key: 'setting', label: 'Cadre d’un nouveau hub', where: 'Fiche technique d’un hub. Les hubs déjà créés gardent le leur.' },
      { key: 'place', label: 'Un lieu du hub', where: 'En-tête de lieu : « Lieu 4 ».' },
      { key: 'placeSheet', label: 'Devant un lieu à remplacer', where: 'Feuille de retour : « remplace la feuille du Lieu 4 ».' },
      { key: 'firstVisit', label: 'Recto d’un lieu', where: '« Lieu 4 · première visite »' },
      { key: 'nextVisits', label: 'Verso d’un lieu', where: '« Lieu 4 · visites courantes »' },
      { key: 'beforeVisit', label: 'Titre du calendrier', where: 'Colonne des feuilles à lire.' },
    ],
  },
  {
    title: 'Le jeu',
    words: [
      { key: 'defeat', label: 'Badge de défaite', where: 'À côté du titre du jour : « 0 PV : encart ◆ ».' },
      { key: 'test', label: 'Un test', where: 'Balise de test : « Test Force ND 8 ».' },
      { key: 'threshold', label: 'La difficulté', where: 'Balise de test : « Test Force ND 8 ».' },
      { key: 'attack', label: 'Attaque du joueur', where: 'Bloc ennemi : « Ton attaque : ».' },
      { key: 'intent', label: 'Action de l’ennemi', where: 'Bloc ennemi, tête du tableau.' },
      { key: 'enemyLife', label: 'Points de vie d’un ennemi', where: 'Bloc ennemi, devant ses cases.' },
    ],
  },
  {
    title: 'Les titres',
    words: [
      { key: 'character', label: 'Rabat personnage', where: 'Titre du rabat.' },
      { key: 'quests', label: 'Rabat quêtes', where: 'Titre du rabat.' },
      { key: 'pack', label: 'Un pack', where: 'Couverture : « Pack 2 ».' },
      { key: 'hub', label: 'Un hub', where: 'Couverture : « Pack 2 · hub ».' },
      { key: 'expedition', label: 'Une expédition', where: 'Couverture : « Expédition 1 ».' },
    ],
  },
];

export const DEFAULT_COLORS: Look['colors'] = {
  paper: '#fbfaf7',
  ink: '#1d1b19',
  mute: '#5d5a55',
  acc: '#c93a25',
  ore: '#2d55c4',
  card: '#eef0f2',
  line: '#d9d6cf',
  chem: '#dde3ec',
  pocket: '#b7c4d8',
  cover: '#1e3a78',
  coverInk: '#f3f1ec',
  coverMute: '#c9d4ee',
  coverAcc: '#ff9a7f',
};

export const COLOR_GROUPS: { title: string; colors: { key: keyof Look['colors']; label: string }[] }[] = [
  {
    title: 'Pages',
    colors: [
      { key: 'paper', label: 'Papier' },
      { key: 'ink', label: 'Texte' },
      { key: 'mute', label: 'Texte discret' },
      { key: 'acc', label: 'Accent' },
      { key: 'ore', label: 'Second accent' },
      { key: 'card', label: 'Fond des blocs' },
      { key: 'line', label: 'Filets' },
    ],
  },
  {
    title: 'Chemise',
    colors: [
      { key: 'cover', label: 'Couverture' },
      { key: 'coverInk', label: 'Texte de couverture' },
      { key: 'coverMute', label: 'Texte discret de couverture' },
      { key: 'coverAcc', label: 'Numéro du pack' },
      { key: 'chem', label: 'Autres faces' },
      { key: 'pocket', label: 'Pochette' },
    ],
  },
];

/** Fonts offered: those shipped with the editor, so that a page measures the same on every machine. */
export const FONTS = {
  alegreya: { label: 'Alegreya (Creuxval)', text: 'Alegreya Sans', title: 'Alegreya SC' },
  barlow: { label: 'Barlow, plus technique', text: 'Barlow', title: 'Barlow Condensed' },
  old: { label: 'Garamond, à l’ancienne', text: 'EB Garamond', title: 'IM Fell English SC' },
  typewriter: { label: 'Courier, machine à écrire', text: 'Courier Prime', title: 'Special Elite' },
  round: { label: 'Nunito, ronde', text: 'Nunito', title: 'Baloo 2' },
} as const satisfies Record<string, { label: string; text: string; title: string }>;

export type FontId = keyof typeof FONTS;

/** Shapes offered; '' is that of Creuxval, left out of the file. */
export const FRAMES: Record<'' | NonNullable<Look['frames']>, string> = { '': 'Arrondis (Creuxval)', square: 'Droits', cut: 'À coins coupés' };
export const BOXES: Record<'' | NonNullable<Look['boxes']>, string> = { '': 'Carrées, à coins arrondis (Creuxval)', square: 'Carrées', round: 'Rondes' };

const isFont = (v: unknown): v is FontId => typeof v === 'string' && Object.hasOwn(FONTS, v);

/** Night rows of the prototype, common to every night. */
export function defaultNightRows(): NightRow[] {
  return [
    { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
    { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
    { action: 'Torche', status: 'optional', effect: '−3 fatigue', quest: false },
  ];
}

export function defaultUniverse(): Universe {
  return { id: CREUXVAL, name: 'Creuxval', words: { ...DEFAULT_WORDS }, look: { colors: { ...DEFAULT_COLORS }, font: 'alegreya' }, nightRows: defaultNightRows() };
}

/** The settings of a look that Creuxval does not have: only those that are set and readable. */
function readExtras(saved: Record<string, unknown> | undefined): Pick<Look, 'frames' | 'boxes' | 'logo'> {
  const { frames, boxes } = saved ?? {};
  const logo = saved?.logo as Partial<Logo> | undefined;
  const size = (v: unknown): v is number => typeof v === 'number' && v > 0 && Number.isFinite(v);
  return {
    ...(frames === 'square' || frames === 'cut' ? { frames } : {}),
    ...(boxes === 'square' || boxes === 'round' ? { boxes } : {}),
    // An image of the file itself, never an address to fetch.
    ...(typeof logo?.image === 'string' && /^data:image\/(png|jpeg|svg\+xml)[;,]/.test(logo.image) && size(logo.width) && size(logo.height)
      ? { logo: { image: logo.image, width: logo.width, height: logo.height } }
      : {}),
  };
}

const COLOR = /^#[0-9a-f]{6}$/i;

/** A universe read from a file: what is missing or unreadable takes Creuxval's value. */
export function completeUniverse(saved: unknown): Universe {
  const base = defaultUniverse();
  if (!saved || typeof saved !== 'object') return base;
  const u = saved as { id?: unknown; name?: unknown; words?: Record<string, unknown>; look?: { colors?: Record<string, unknown>; font?: unknown; [extra: string]: unknown }; nightRows?: unknown; origin?: unknown; kept?: unknown };
  const origin = readOrigin(u.origin);
  const pick = <T extends object>(defaults: T, values: Record<string, unknown> | undefined, valid: (v: string) => boolean): T =>
    Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, typeof values?.[k] === 'string' && valid(values[k] as string) ? values[k] : d])) as T;
  return {
    id: typeof u.id === 'string' && u.id ? u.id : base.id,
    name: typeof u.name === 'string' ? u.name : base.name,
    words: pick(base.words, u.words, () => true),
    look: { colors: pick(base.look.colors, u.look?.colors, (v) => COLOR.test(v)), font: isFont(u.look?.font) ? u.look!.font : base.look.font, ...readExtras(u.look) },
    nightRows: Array.isArray(u.nightRows) ? (u.nightRows as NightRow[]) : base.nightRows,
    ...(origin ? { origin } : {}),
    ...(Array.isArray(u.kept) ? { kept: u.kept.filter((k): k is string => typeof k === 'string') } : {}),
  };
}

function readOrigin(saved: unknown): UniverseOrigin | undefined {
  const o = saved as Partial<Extract<UniverseOrigin, { kind: 'copy' }>> | { kind: 'blank' } | null | undefined;
  if (o?.kind === 'blank') return { kind: 'blank' };
  if (o?.kind !== 'copy') return undefined;
  return {
    kind: 'copy',
    name: typeof o.name === 'string' ? o.name : '',
    texts: Array.isArray(o.texts) ? o.texts.filter((t) => typeof t === 'string') : [],
    elements: Array.isArray(o.elements) ? o.elements.filter((e) => typeof e?.name === 'string').map((e) => ({ name: e.name, words: typeof e.words === 'string' ? e.words : '', test: !!e.test })) : [],
  };
}

const differing = <T extends object>(values: T, defaults: T): Partial<T> =>
  Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== defaults[k as keyof T])) as Partial<T>;

/**
 * What a pack file keeps of its universe: which one it is, and the words
 * and look that differ from Creuxval's, so that it reads right when its game is not
 * open. Nothing for a pack of an untouched Creuxval: its file stays as it was.
 */
export function savedUniverse(u: Universe): object | undefined {
  const words = differing(u.words, DEFAULT_WORDS);
  const colors = differing(u.look.colors, DEFAULT_COLORS);
  const look = { ...(Object.keys(colors).length ? { colors } : {}), ...(u.look.font !== 'alegreya' ? { font: u.look.font } : {}), ...readExtras({ ...u.look }) };
  const own = { ...(Object.keys(words).length ? { words } : {}), ...(Object.keys(look).length ? { look } : {}) };
  if (u.id === CREUXVAL && !Object.keys(own).length) return undefined;
  return { id: u.id, name: u.name, ...own };
}

// ---- Words ----

/** The words of a pack's universe; an emptied word falls back to the usual one. */
export function wordsOf(data?: Pick<PackData, 'universe'>): Words {
  const words = data?.universe?.words;
  if (!words) return DEFAULT_WORDS;
  return Object.fromEntries(Object.entries(DEFAULT_WORDS).map(([k, d]) => [k, words[k as keyof Words]?.trim() || d])) as unknown as Words;
}

const lower = (word: string) => word.charAt(0).toLowerCase() + word.slice(1);
const plural = (word: string) => (/[sxz]$/i.test(word) ? word : `${word}s`);

/** « jour », inside a sentence. */
export const dayWord = (words: Words): string => lower(words.day);
/** « 1 jour », « 3 jours ». */
export const dayCount = (words: Words, n: number): string => `${n} ${n > 1 ? plural(dayWord(words)) : dayWord(words)}`;
/** « Jours », before a range. */
export const daysTitle = (words: Words): string => plural(words.day);

/** « la ville » → « à la ville », « le port » → « au port ». */
export const toPlace = (name: string): string => (/^les? /i.test(name) ? name.replace(/^le /i, 'au ').replace(/^les /i, 'aux ') : `à ${name}`);
/** « la ville » → « de la ville », « le port » → « du port ». */
export const ofPlace = (name: string): string => (/^les? /i.test(name) ? name.replace(/^le /i, 'du ').replace(/^les /i, 'des ') : `de ${name}`);

// ---- Look ----

const COLOR_VARS: Record<keyof Look['colors'], string> = {
  paper: '--paper',
  ink: '--ink',
  mute: '--mute',
  acc: '--acc',
  ore: '--ore',
  card: '--card',
  line: '--line',
  chem: '--chem',
  pocket: '--pocket',
  cover: '--cover',
  coverInk: '--cover-ink',
  coverMute: '--cover-mute',
  coverAcc: '--cover-acc',
};

/** CSS custom properties of a look, read by the charter: only what differs from it, undefined when nothing does. */
export function lookVars(data: Pick<PackData, 'universe'>): Record<string, string> | undefined {
  const { colors, font } = data.universe.look;
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(differing(colors, DEFAULT_COLORS))) vars[COLOR_VARS[key as keyof Look['colors']]] = value;
  // The cover's title and the pocket's seam have a shade of their own in the charter: they follow the colour next to them.
  if (vars['--cover-ink']) vars['--cover-title'] = vars['--cover-ink'];
  if (vars['--pocket']) vars['--seam'] = `color-mix(in srgb, ${colors.pocket} 65%, ${colors.ink})`;
  if (font !== 'alegreya') {
    vars['--font-text'] = `'${FONTS[font].text}'`;
    vars['--font-title'] = `'${FONTS[font].title}'`;
  }
  return Object.keys(vars).length ? vars : undefined;
}

/** Printed width of a logo, in a column wide enough. */
export const logoWidthMm = ({ width, height }: Pick<Logo, 'width' | 'height'>): number => Math.min(LOGO.maxWidthMm, (LOGO.maxHeightMm * width) / height);

/** Contrast ratio of two colours (WCAG): 1 to 21. */
export function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Below this ratio, a text is hard to read once printed. */
export const MIN_CONTRAST = 4;

const READ_ON: [keyof Look['colors'], keyof Look['colors']][] = [
  ['ink', 'paper'],
  ['ink', 'card'],
  ['ink', 'chem'],
  ['ink', 'pocket'],
  ['mute', 'paper'],
  ['mute', 'chem'],
  ['acc', 'paper'],
  ['ore', 'paper'],
  ['coverInk', 'cover'],
  ['coverMute', 'cover'],
  ['coverAcc', 'cover'],
];

/** The pairs of colours that make a text hard to read: « Texte discret sur Papier ». */
export function poorContrasts(look: Look): string[] {
  const label = Object.fromEntries(COLOR_GROUPS.flatMap((g) => g.colors.map((c) => [c.key, c.label]))) as Record<keyof Look['colors'], string>;
  return READ_ON.filter(([text, ground]) => contrast(look.colors[text], look.colors[ground]) < MIN_CONTRAST).map(([text, ground]) => `${label[text]} sur ${label[ground]}`);
}
