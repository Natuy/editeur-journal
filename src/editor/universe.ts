/**
 * The universes this browser keeps. The current one is that of the open pack
 * or campaign; the others wait to be chosen for a new pack, or named by a pack
 * that is opened. Each is a whole game file (see model/game.ts).
 */
import { forgetGame, gameOf, getGame, keepGame, knownGames, parseGame, serializeGame, setGame, type Game } from '../model/game';
import { refreshPlayer } from '../model/player';
import type { Pack } from '../model/types';
import { apply, notify } from './actions';
import { sharePlayer } from './campaign';
import { getState, pack, setState } from './store';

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
  forgetGame(id);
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
