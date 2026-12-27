/**
 * Game level (niveau du jeu): what every pack shares. The character flap
 * (rabat personnage) and the creation sheet (the player makes a character
 * once) are common to all packs and edited apart from them; the
 * echoes of published packs are kept so that a Renvoi d'écho can offer them.
 *
 * The game is stored apart from packs (its own file, and the browser's
 * storage in the editor). This module holds the current game, read by the
 * pack model when a pack is created or opened.
 */
import { originOf } from './adapt';
import { createBlock, createSheet, newId } from './pack';
import { rich, text, toPlain } from './richtext';
import type { LibraryItem } from './library';
import { completeElement, defaultPlayer, linkStats } from './player';
import type { Block, PlayerElement, RichText, Sheet, Universe } from './types';
import { completeUniverse, CREUXVAL, defaultUniverse } from './universe';

/** Echo of a published pack, as the following packs refer to it. */
export interface PublishedEcho {
  /** Title of the pack that declared the echo. */
  pack: string;
  number: number;
  subject: string;
  outcomes: string[];
}

export interface Game {
  /** Univers: its name, printed words, look and first night rows (see universe.ts). */
  universe: Universe;
  /** Éléments du joueur: what the character sheet is made of (see player.ts). */
  player: PlayerElement[];
  characterFlap: Sheet;
  creationSheet: Sheet;
  echoes: PublishedEcho[];
  /** Bibliothèque de modèles: enemies and encarts reused between packs. */
  library: LibraryItem[];
}

/** Name of the game file, in the folder of a campaign or of a universe saved alone. */
export const GAME_FILE_NAME = 'jeu.json';
export const GAME_FILE_KIND = 'editeur-journal/game';
/** Several universes in one file: each as its own game file. */
export const UNIVERSES_FILE_KIND = 'editeur-journal/universes';
export const UNIVERSES_FILE_VERSION = 1;
/**
 * 3: the player elements are declared (lot 12a); before, they were those of Creuxval.
 * 4: the game is a universe (lot 12c); before, it was Creuxval's.
 */
export const GAME_FILE_VERSION = 4;

/**
 * Character flap of the prototype (#flapL), as printed: what only makes
 * sense on a screen (bars that fill, « aucun trait choisi », buttons that
 * open a page) is left out.
 */
export function defaultCharacterFlap(): Sheet {
  const sheet = createSheet('characterFlap', 'characterFlap');
  const counter = (resource: string, max: number | null = null) => createBlock('counter', { resource, label: '', start: null, max });
  const boxes = (id: string) => createBlock('track', { track: id, label: '' });
  const box = (id: string) => createBlock('checkbox', { ref: { kind: 'element', id }, label: '' });
  const title = (text: string) => createBlock('sectionTitle', { text });
  const blocks: Block[] = [
    createBlock('faceNote', { text: "Tout ce qui est noté ici te suit d'un pack à l'autre." }),
    createBlock('traitBox', {}),
    title('Points de vie'),
    counter('game:pv'),
    counter('game:pvmax'),
    title('Fatigue'),
    counter('game:fatigue', 10),
    createBlock('faceNote', { text: 'Au-delà de 10, chaque point en trop fait perdre 1 PV.' }),
    title('Caractéristiques'),
    boxes('game:force'),
    boxes('game:agilite'),
    boxes('game:esprit'),
    title('Ressources'),
    counter('game:or'),
    counter('game:rations'),
    counter('game:torches'),
    counter('game:charges'),
    counter('game:bandages'),
    title('Inventaire'),
    box('game:pioche'),
    box('game:corde'),
    title('La nuit ☾'),
    createBlock('helpBox', {
      text: [
        rich('À chaque fin de journée, la page liste les actions de la nuit. Coche celles que tu fais : leur effet est noté à côté.'),
        rich("Une torche à 0 charge s'éteint : allume-en une autre (3 charges)."),
      ],
      button: '',
    }),
    title('À 0 PV'),
    createBlock('helpBox', {
      text: [rich("Lis l'encart indiqué à côté du titre du jour, sur la page de défaite (face 2 de la chemise).")],
      button: '',
    }),
    title('Notes et objets uniques'),
    createBlock('freeText', { placeholder: 'Objets uniques et leurs effets, souvenirs utiles…', lines: 3 }),
  ];
  sheet.faces[0].blocks = blocks;
  return sheet;
}

/** Creation sheet of the prototype, without what is told of its pack: how to play, the trait, and a memo on the verso. */
export function defaultCreationSheet(): Sheet {
  const sheet = createSheet('single', 'creation');
  const bold = (value: string): RichText => [{ type: 'text', text: value, marks: ['bold'] }];
  const rule = (term: string, value: string) => ({ term: text(term), text: text(value) });
  sheet.faces[0].blocks = [
    createBlock('pageTitle', { text: 'Avant de partir' }),
    createBlock('lede', { text: text("À faire une seule fois : ton personnage te suit d'un pack à l'autre.") }),
    createBlock('rulesBox', {
      rules: [
        rule('Test', 'lance 2d6 et ajoute la caractéristique demandée. Tu réussis si le total atteint le niveau de difficulté (ND).'),
        rule('Caractéristiques', 'Force, Agilité et Esprit valent leur nombre de cases cochées. +1 : coche une case. À 4 cases, un point de plus est perdu.'),
        rule('Obscur', 'sans charge de torche, tes tests et attaques prennent −2.'),
        { term: [], text: [...bold('Fatigue'), ...text(' (0 à 10) : +2 chaque jour, plus certains choix. Au-delà de 10, chaque point en trop fait perdre 1 PV à la place.')] },
        rule('☾ Fin de journée', "arrête-toi là pour aujourd'hui et applique la routine de la nuit (rabat de gauche)."),
        rule('Recto verso', "ne retourne une page qu'une fois tout son recto joué. Les versos révèlent les conséquences de tes choix."),
        rule('À 0 PV', "lis l'encart indiqué à côté du titre du jour, sur la page de défaite de la chemise."),
      ],
    }),
    {
      ...createBlock('step', { title: 'Choisis ton trait' }),
      children: [
        createBlock('cardChoice', {
          cards: [
            { title: 'Vision nocturne', text: text("Esprit +1. Dans l'Obscur, aucune pénalité et aucune charge de torche à barrer en journée.") },
            { title: 'Entraînement militaire', text: text('Force +1, PV max 12. Tes attaques infligent +1 dégât.') },
            { title: 'Sens de la roche', text: text('Agilité +1. +2 aux tests contre les éboulements et les pièges.') },
          ],
        }),
        createBlock('paragraph', {
          text: [
            ...text('Coche ensuite '),
            ...bold('1 case de plus'),
            ...text(' dans la caractéristique de ton choix. Ton équipement de départ (8 or, 2 rations, 1 torche, une pioche) est déjà noté sur ta fiche.'),
          ],
        }),
      ],
    } as Block,
    createBlock('turnHint', { text: text('Retourne la feuille une fois ton trait choisi.') }),
  ];
  sheet.faces[1].blocks = [
    createBlock('pageTitle', { text: 'Aide-mémoire' }),
    createBlock('lede', { text: text('À relire quand tu as un doute en cours de partie.') }),
    createBlock('rulesBox', {
      rules: [
        rule('Test', '2d6 + caractéristique ≥ ND.'),
        rule('Combat', "à chaque tour, 2d6 + Force contre la défense de l'ennemi pour l'atteindre, puis 1d6 pour son intention."),
        rule('Obscur', "sans charge de torche, −2 aux tests et attaques. Chaque jour dans l'Obscur coûte 1 charge (pas avec Vision nocturne)."),
        rule('Fatigue', '+2 par jour et selon tes choix. Au-delà de 10, chaque point en trop fait perdre 1 PV.'),
        rule('Nuit ☾', '+2 fatigue pour la journée. Une ration : +1 PV. Un feu (1 charge) : −3 fatigue.'),
        rule('Repères', 'ce que tu as fait ou appris dans un pack. Coche-les sur sa feuille de quêtes ; ils restent dans ce pack.'),
        rule(
          'Échos',
          "ce que le monde retient de toi. Tu les coches au dos de la chemise à la fin d'un pack. Quand un autre pack dit « Si tu as Joris : sauvé (Le chant sous Creuxval) », va relire le dos de cette chemise.",
        ),
        rule('Objets uniques', 'écris-les dans les notes de ta fiche, avec leur effet.'),
      ],
    }),
  ];
  return sheet;
}

/** Character flap of an empty universe: room for notes, until the author declares elements. */
export function blankCharacterFlap(): Sheet {
  const sheet = createSheet('characterFlap', 'characterFlap');
  sheet.faces[0].blocks = [createBlock('sectionTitle', { text: 'Notes' }), createBlock('freeText', { placeholder: 'Souvenirs utiles…', lines: 6 })];
  return sheet;
}

/** Creation sheet of an empty universe: how a roll works, the same in every universe. */
export function blankCreationSheet(): Sheet {
  const sheet = createSheet('single', 'creation');
  sheet.faces[0].blocks = [
    createBlock('pageTitle', { text: 'Avant de partir' }),
    createBlock('rulesBox', { rules: [{ term: text('Le jet'), text: text('lance 2d6 et ajoute le bonus demandé. Tu réussis si le total atteint le seuil indiqué.') }] }),
  ];
  return sheet;
}

export function defaultGame(): Game {
  return { universe: defaultUniverse(), player: defaultPlayer(), characterFlap: defaultCharacterFlap(), creationSheet: defaultCreationSheet(), echoes: [], library: [] };
}

let current: Game | undefined;
/** The universes known, by id: the current one and those the editor keeps. */
const known = new Map<string, Game>();

/** The current game (the default one until the editor loads the saved game). */
export function getGame(): Game {
  if (!current) setGame(gameOf({ id: CREUXVAL })!);
  return current!;
}

export function setGame(game: Game): void {
  current = game;
  known.set(game.universe.id, game);
}

/** Keeps a universe at hand without making it the current one. */
export function keepGame(game: Game): void {
  known.set(game.universe.id, game);
  if (current?.universe.id === game.universe.id) current = game;
}

export function forgetGame(id: string): void {
  if (id !== current?.universe.id) known.delete(id);
}

/** The game of the universe a pack names, if it is known; a pack that names none belongs to Creuxval's, always known. */
export function gameOf(universe: { id?: string } | undefined): Game | undefined {
  const id = universe?.id || CREUXVAL;
  if (id === CREUXVAL && !known.has(id)) known.set(id, defaultGame());
  return known.get(id);
}

/** Every universe known, by name. */
export function knownGames(): Game[] {
  gameOf(undefined);
  return [...known.values()].sort((a, b) => a.universe.name.localeCompare(b.universe.name, 'fr'));
}

/** A universe that starts as a copy of another: its own id, and no published echo yet. */
export function newGame(name: string, from: Game = getGame()): Game {
  const copy = structuredClone(from);
  const { kept: _kept, ...universe } = copy.universe;
  return { ...copy, universe: { ...universe, id: newId(), name, origin: originOf(from) }, echoes: [] };
}

/** The same universe under another id: what tells it from the one it comes from is its name only. */
export function twinGame(game: Game, name: string): Game {
  const copy = structuredClone(game);
  return { ...copy, universe: { ...copy.universe, id: newId(), name } };
}

/** An empty universe: no element, no night; only its words and look are those of Creuxval. */
export function blankGame(name: string): Game {
  return {
    universe: { ...defaultUniverse(), id: newId(), name, nightRows: [], origin: { kind: 'blank' } },
    player: [],
    characterFlap: blankCharacterFlap(),
    creationSheet: blankCreationSheet(),
    echoes: [],
    library: [],
  };
}

/** A copy of the game's character flap, to hold in a pack being edited. */
export function characterFlapCopy(): Sheet {
  return structuredClone(getGame().characterFlap);
}

/** A copy of the game's creation sheet, held the same way. */
export function creationSheetCopy(): Sheet {
  return structuredClone(getGame().creationSheet);
}

/** A copy of the game's universe, held in the data of a pack being edited. */
export function universeCopy(): Universe {
  return structuredClone(getGame().universe);
}

/** A copy of the game's player elements, held in the data of a pack being edited. */
export function playerCopy(): PlayerElement[] {
  return structuredClone(getGame().player);
}

const gameFile = (game: Game) => ({ kind: GAME_FILE_KIND, version: GAME_FILE_VERSION, game });

export function serializeGame(game: Game): string {
  return JSON.stringify(gameFile(game), null, 2) + '\n';
}

/** Every universe in one file (« Tout exporter »). */
export function serializeGames(games: Game[]): string {
  return JSON.stringify({ kind: UNIVERSES_FILE_KIND, version: UNIVERSES_FILE_VERSION, universes: games.map(gameFile) }, null, 2) + '\n';
}

export class GameFileError extends Error {}

/** Said once to the author when a game made before the player elements is opened. */
export const GAME_NOTE = 'La fiche du joueur se compose maintenant avec des éléments déclarés : Force, Agilité et Esprit y sont devenus des lots de quatre cases.';

/** A flap made before version 3: the characteristics become rows of boxes, the pick and the rope boxes of the sheet. */
function migrateFlap(flap: Sheet): void {
  for (const face of flap.faces)
    face.blocks = face.blocks.map((b): Block => {
      if (b.type === 'counter' && ['game:force', 'game:agilite', 'game:esprit'].includes(b.params.resource))
        return { ...createBlock('track', { track: b.params.resource, label: b.params.label }), id: b.id };
      const id = b.type === 'checkbox' && !b.params.ref ? { Pioche: 'game:pioche', Corde: 'game:corde' }[b.params.label.trim()] : undefined;
      return b.type === 'checkbox' && id ? { ...b, params: { ...b.params, ref: { kind: 'element', id }, label: '' } } : b;
    });
}

/** The paragraph of the free point, when the author never changed it, speaks of boxes. */
function migrateCreation(sheet: Sheet): void {
  const old = /^Ajoute ensuite 1 point libre à la caractéristique de ton choix\. .*; coche aussi ta pioche\.$/;
  const step = defaultCreationSheet().faces[0].blocks.find((b) => b.type === 'step')!;
  const now = step.children!.find((b) => b.type === 'paragraph')!;
  const visit = (b: Block) => {
    if (b.type === 'paragraph' && old.test(toPlain(b.params.text))) b.params.text = (now.params as { text: RichText }).text;
    b.children?.forEach(visit);
  };
  sheet.faces.forEach((f) => f.blocks.forEach(visit));
}

/** Whether a game was saved before the player elements: brought up to date by parseGame, the author is told. */
const isOld = (data: { version?: number; game?: Partial<Game> }): boolean => (data.version ?? 1) < 3 && !data.game?.player;

export function isOldGame(json: string): boolean {
  try {
    return isOld(JSON.parse(json) as { version?: number; game: Partial<Game> });
  } catch {
    return false;
  }
}

export function parseGame(json: string): Game {
  let data: { kind?: string; version?: number; game?: Partial<Game> };
  try {
    data = JSON.parse(json);
  } catch {
    throw new GameFileError("Ce fichier n'est pas un JSON valide.");
  }
  if (data?.kind !== GAME_FILE_KIND || !data.game) throw new GameFileError("Ce fichier n'est pas un fichier de jeu.");
  if ((data.version ?? 1) > GAME_FILE_VERSION) throw new GameFileError("Ce fichier vient d'une version plus récente de l'éditeur.");
  const flap = data.game.characterFlap;
  if (!flap || flap.template !== 'characterFlap' || !Array.isArray(flap.faces) || flap.faces.length !== 1) {
    throw new GameFileError('Rabat personnage absent ou invalide.');
  }
  // Version 1: the creation sheet was still in the packs.
  const creation = data.game.creationSheet;
  if (creation && (!(creation.template === 'single' || creation.template === 'double') || !Array.isArray(creation.faces))) throw new GameFileError('Feuille de création invalide.');
  if (isOld(data)) {
    migrateFlap(flap);
    if (creation) migrateCreation(creation);
    linkStats(data.game);
  }
  return {
    universe: completeUniverse(data.game.universe),
    player: Array.isArray(data.game.player) ? data.game.player.map(completeElement) : defaultPlayer(),
    characterFlap: flap,
    creationSheet: creation ?? defaultCreationSheet(),
    echoes: Array.isArray(data.game.echoes) ? data.game.echoes : [],
    library: Array.isArray(data.game.library) ? data.game.library : [],
  };
}

/** The universes of a file: a game file, or that of « Tout exporter ». None is given when one of them cannot be read. */
export function parseGames(json: string): Game[] {
  let data: { kind?: string; version?: number; universes?: unknown };
  try {
    data = JSON.parse(json);
  } catch {
    throw new GameFileError("Ce fichier n'est pas un JSON valide.");
  }
  if (data?.kind !== UNIVERSES_FILE_KIND) return [parseGame(json)];
  if ((data.version ?? 1) > UNIVERSES_FILE_VERSION) throw new GameFileError("Ce fichier vient d'une version plus récente de l'éditeur.");
  if (!Array.isArray(data.universes)) throw new GameFileError("Ce fichier ne contient pas d'univers.");
  return data.universes.map((u) => parseGame(JSON.stringify(u)));
}

/** Adds or replaces the echoes of a pack in the library (matched by pack title). */
export function publishEchoes(game: Game, pack: string, number: number, echoes: { subject: string; outcomes: string[] }[]): Game {
  const others = game.echoes.filter((e) => e.pack !== pack);
  return {
    ...game,
    echoes: [...others, ...echoes.map((e) => ({ pack, number, subject: e.subject, outcomes: [...e.outcomes] }))],
  };
}
