/**
 * Game level (niveau du jeu): what every pack shares. The character flap
 * (rabat personnage) is common to all packs and edited apart from them; the
 * echoes of published packs are kept so that a Renvoi d'écho can offer them.
 *
 * The game is stored apart from packs (its own file, and the browser's
 * storage in the editor). This module holds the current game, read by the
 * pack model when a pack is created or opened.
 */
import { createBlock, createSheet } from './pack';
import { rich } from './richtext';
import type { LibraryItem } from './library';
import type { Block, Sheet } from './types';

/** Echo of a published pack, as the following packs refer to it. */
export interface PublishedEcho {
  /** Title of the pack that declared the echo. */
  pack: string;
  number: number;
  subject: string;
  outcomes: string[];
}

export interface Game {
  characterFlap: Sheet;
  echoes: PublishedEcho[];
  /** Bibliothèque de modèles: enemies and encarts reused between packs. */
  library: LibraryItem[];
}

export const GAME_FILE_KIND = 'editeur-journal/game';
export const GAME_FILE_VERSION = 1;

/**
 * Character flap of the prototype (#flapL), as printed: what only makes
 * sense on a screen (bars that fill, « aucun trait choisi », buttons that
 * open a page) is left out.
 */
export function defaultCharacterFlap(): Sheet {
  const sheet = createSheet('characterFlap', 'characterFlap');
  const counter = (resource: string, max: number | null = null) => createBlock('counter', { resource, label: '', start: null, max });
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
    counter('game:force'),
    counter('game:agilite'),
    counter('game:esprit'),
    title('Ressources'),
    counter('game:or'),
    counter('game:rations'),
    counter('game:torches'),
    counter('game:charges'),
    counter('game:bandages'),
    title('Inventaire'),
    createBlock('checkbox', { ref: null, label: 'Pioche', reminder: '' }),
    createBlock('checkbox', { ref: null, label: 'Corde', reminder: '' }),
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

export function defaultGame(): Game {
  return { characterFlap: defaultCharacterFlap(), echoes: [], library: [] };
}

let current: Game | undefined;

/** The current game (the default one until the editor loads the saved game). */
export function getGame(): Game {
  current ??= defaultGame();
  return current;
}

export function setGame(game: Game): void {
  current = game;
}

/** A copy of the game's character flap, to hold in a pack being edited. */
export function characterFlapCopy(): Sheet {
  return structuredClone(getGame().characterFlap);
}

export function serializeGame(game: Game): string {
  return JSON.stringify({ kind: GAME_FILE_KIND, version: GAME_FILE_VERSION, game }, null, 2) + '\n';
}

export class GameFileError extends Error {}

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
  return {
    characterFlap: flap,
    echoes: Array.isArray(data.game.echoes) ? data.game.echoes : [],
    library: Array.isArray(data.game.library) ? data.game.library : [],
  };
}

/** Adds or replaces the echoes of a pack in the library (matched by pack title). */
export function publishEchoes(game: Game, pack: string, number: number, echoes: { subject: string; outcomes: string[] }[]): Game {
  const others = game.echoes.filter((e) => e.pack !== pack);
  return {
    ...game,
    echoes: [...others, ...echoes.map((e) => ({ pack, number, subject: e.subject, outcomes: [...e.outcomes] }))],
  };
}
