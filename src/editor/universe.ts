/**
 * The universes this browser keeps. The current one is that of the open pack
 * or campaign; the others wait to be chosen for a new pack, or named by a pack
 * that is opened. Each is a whole game file (see model/game.ts).
 */
import { defaultGame, forgetGame, gameOf, getGame, keepGame, knownGames, parseGame, serializeGame, setGame, twinGame, type Game } from '../model/game';
import { freeName, refreshPlayer } from '../model/player';
import type { Pack } from '../model/types';
import { apply, notify } from './actions';
import { sharePlayer } from './campaign';
import { getState, pack, setState } from './store';
import { fingerprint, forgetSaves, isSaved } from './universeSaves';

/** The current game, as before universes. */
export const KEY = 'editeur-journal/game';
/** The other universes: their game files, as strings. */
const SHELF = 'editeur-journal/universes';

function save(): void {
  setState((s) => ({ gameRevision: s.gameRevision + 1 }));
  const current = getGame();
  try {
    localStorage.setItem(KEY, serializeGame(current));
    localStorage.setItem(SHELF, JSON.stringify(knownGames().filter((g) => g !== current).map(serializeGame)));
  } catch {
    notify("Le fichier du jeu (univers, fiche du joueur, rabat personnage, feuille de création) n'a pas pu être enregistré dans le navigateur.", 'error');
  }
}

/** Puts back the universes kept, apart from the current one. */
export function loadUniverses(): void {
  try {
    for (const json of JSON.parse(localStorage.getItem(SHELF) ?? '[]') as string[]) {
      try {
        keepGame(parseGame(json));
      } catch {
        // A damaged universe is left out; the others are kept.
      }
    }
  } catch {
    // No list to read.
  }
}

/** The game becomes the current one, and is saved. */
export function store(game: Game): void {
  setGame(game);
  save();
}

/** Keeps a universe for later, without leaving the current one. */
export function keep(game: Game): void {
  keepGame(game);
  save();
}

/** Makes a known universe the current one. */
export function useUniverse(id: string): void {
  const game = gameOf({ id });
  if (game && game !== getGame()) store(game);
}

/** The universe of a pack about to be shown; when this browser does not know it, the current one stays (the checks say so). */
export function useUniverseOf(p: Pack): void {
  useUniverse(p.data.universe.id);
}

export function removeUniverse(id: string): void {
  if (id === getGame().universe.id) return;
  forgetGame(id);
  forgetSaves(id);
  save();
}

/** The open pack, or every pack of the open campaign, goes to a universe (undoable for the pack shown). */
export function enterUniverse(game: Game): void {
  store(game);
  const p = pack();
  const data = { ...p.data, universe: structuredClone(game.universe), player: refreshPlayer(game.player, p) };
  apply({ ...p, data, characterFlap: structuredClone(game.characterFlap), creationSheet: structuredClone(game.creationSheet) }, `enter:${game.universe.id}`);
  const { campaign } = getState();
  if (campaign) setState({ campaign: sharePlayer(campaign) });
}

// ---- A universe that arrives, from a file or online ----

/** « mine »: the browser's version stays; « theirs »: the one that arrives takes its place; « both »: one of them goes under another name. */
export type UniverseAnswer = 'mine' | 'theirs' | 'both';

export interface UniverseQuestion {
  name: string;
  /** The universe of a campaign being opened: the campaign keeps its own whatever happens. */
  campaign?: string;
  answer: (a: UniverseAnswer | undefined) => void;
}

function ask(question: Omit<UniverseQuestion, 'answer'>): Promise<UniverseAnswer | undefined> {
  return new Promise((resolve) =>
    setState({
      universeQuestion: {
        ...question,
        answer: (a) => {
          setState({ universeQuestion: undefined });
          resolve(a);
        },
      },
    }),
  );
}

const known = (id: string) => knownGames().find((g) => g.universe.id === id);

/** The Creuxval every browser starts with is nobody's work. */
export const isUntouched = (game: Game): boolean => fingerprint(game) === fingerprint(defaultGame());

/** The browser's version of a universe, when replacing it by this one would lose something. */
function versionAtRisk(game: Game): Game | undefined {
  const mine = known(game.universe.id);
  if (!mine) return undefined;
  return fingerprint(mine) === fingerprint(game) || isUntouched(mine) ? undefined : mine;
}

const twin = (game: Game, suffix: string): Game =>
  twinGame(game, freeName(knownGames().map((g) => ({ name: g.universe.name })), `${game.universe.name} (${suffix})`));

/** The universe of the open pack is replaced in the pack too; another one only on its shelf. */
export function replaceUniverse(game: Game): void {
  if (pack().data.universe.id === game.universe.id) enterUniverse(game);
  else keep(game);
}

/**
 * Adds a universe to those of the browser. Another version of it is never
 * replaced without asking. Gives the universe as it is kept (the browser's
 * own one for « mine »), and what was answered.
 */
export async function receiveUniverse(game: Game): Promise<{ game: Game; answer?: UniverseAnswer } | undefined> {
  const mine = versionAtRisk(game);
  if (!mine) {
    const same = known(game.universe.id);
    if (same && fingerprint(same) === fingerprint(game)) return { game: same };
    replaceUniverse(game);
    return { game };
  }
  const answer = await ask({ name: game.universe.name });
  if (!answer) return undefined;
  if (answer === 'mine') return { game: mine, answer };
  if (answer === 'theirs') {
    replaceUniverse(game);
    return { game, answer };
  }
  const copy = twin(game, 'importé');
  keep(copy);
  return { game: copy, answer };
}

/**
 * The game of a campaign becomes the current one. When the browser holds
 * another version of its universe, saved nowhere else, the author says what becomes
 * of it. Gives what to tell the author; undefined when the opening is given up.
 */
export async function receiveCampaignGame(game: Game, campaign: string): Promise<string | undefined> {
  const mine = versionAtRisk(game);
  let told = '';
  if (mine && isSaved(mine)) told = ` Son univers « ${game.universe.name} » n'est pas le même que celui de ce navigateur : la campagne utilise le sien.`;
  else if (mine) {
    const answer = await ask({ name: mine.universe.name, campaign });
    if (!answer) return undefined;
    if (answer === 'both') {
      const copy = twin(mine, 'copie du navigateur');
      keepGame(copy);
      told = ` Ta version de l'univers est gardée sous le nom « ${copy.universe.name} ».`;
    }
  }
  store(game);
  return told;
}
