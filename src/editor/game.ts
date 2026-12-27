/**
 * The game in the editor: loaded from the browser's storage at start, saved
 * whenever the character flap, the creation sheet or the player elements held by the current pack change (edit, undo,
 * redo), exported and imported as its own file.
 */
import { blankCharacterFlap, blankCreationSheet, defaultCharacterFlap, defaultCreationSheet, GAME_FILE_NAME, GAME_NOTE, gameOf, getGame, isOldGame, knownGames, parseGame, parseGames, publishEchoes, serializeGame, serializeGames, setGame, type Game } from '../model/game';
import { apply, insertBlockAt, notify, selectBlock, showView } from './actions';
import { addToLibrary, blockItem, defeatItem, instantiate, instantiateDefeat, type LibraryItem } from '../model/library';
import * as ops from '../model/pack';
import { withoutMissing } from '../model/player';
import type { InsertPosition } from '../model/pack';
import { CREUXVAL } from '../model/universe';
import { sharePlayer } from './campaign';
import { download } from './files';
import { enterUniverse, KEY, loadUniverses, receiveUniverse, store } from './universe';
import { noteCopy } from './universeSaves';
import { getState, pack, setState, subscribe } from './store';

/** Loads the saved game, if any, and the other universes this browser keeps. Call before restoring or opening a pack. Returns what its migration tells the author. */
export function loadSavedGame(): string {
  loadUniverses();
  try {
    const json = localStorage.getItem(KEY);
    if (json) setGame(parseGame(json));
    if (json && isOldGame(json)) {
      localStorage.setItem(KEY, serializeGame(getGame()));
      return GAME_NOTE;
    }
  } catch {
    // A damaged saved game is ignored: the default one is used.
  }
  return '';
}

/** Saves the common sheets each time the pack's copy of them changes. */
export function startGameSave(): void {
  let last = { flap: pack().characterFlap, creation: pack().creationSheet, elements: pack().data.player, universe: pack().data.universe };
  subscribe(() => {
    const { characterFlap: flap, creationSheet: creation, data } = getState().history.present;
    const { player: elements, universe } = data;
    if (flap === last.flap && creation === last.creation && elements === last.elements && universe === last.universe) return;
    last = { flap, creation, elements, universe };
    // An absent element belongs to another game.
    const player = elements.filter((e) => !e.absent);
    // An undo may bring back the universe the pack had before. One this browser does not know is not mixed with the current one.
    const current = getGame();
    const game = gameOf(universe) ?? current;
    const own = game.universe.id === universe.id ? universe : game.universe;
    if (game === current && JSON.stringify([own, flap, creation, player]) === JSON.stringify([game.universe, game.characterFlap, game.creationSheet, game.player])) return;
    store({ ...game, universe: structuredClone(own), player: structuredClone(player), characterFlap: structuredClone(flap), creationSheet: structuredClone(creation) });
    const { campaign } = getState();
    if (campaign && JSON.stringify([own, player]) !== JSON.stringify([current.universe, current.player])) setState({ campaign: sharePlayer(campaign) });
  });
}

/** « jeu-le-convoi.json »; « jeu.json » for Creuxval, as before universes. */
function gameFileName(game: Game): string {
  const slug = game.universe.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return game.universe.id === CREUXVAL || !slug ? GAME_FILE_NAME : `jeu-${slug}.json`;
}

export function exportGame(game: Game = getGame()): void {
  const name = gameFileName(game);
  download(new Blob([serializeGame(game)], { type: 'application/json' }), name);
  noteCopy(game, { where: 'file', label: name });
  notify(`Fichier du jeu de « ${game.universe.name} » exporté (univers, éléments du joueur, rabat personnage, feuille de création et échos publiés).`);
}

const ALL_FILE_NAME = 'mes-univers.json';

/** Every universe of the browser in one file. */
export function exportAllGames(): void {
  const games = knownGames();
  download(new Blob([serializeGames(games)], { type: 'application/json' }), ALL_FILE_NAME);
  for (const g of games) noteCopy(g, { where: 'file', label: ALL_FILE_NAME });
  notify(`${games.length} univers exportés dans un seul fichier, « ${ALL_FILE_NAME} ». Les packs n'y sont pas.`);
}

/** Imports a game file, or that of « Tout exporter »: a version the browser already has is replaced only if the author says so. */
export async function importGame(list: FileList | File[] | null): Promise<void> {
  const file = list?.[0];
  if (!file) return;
  try {
    const json = await file.text();
    const games = parseGames(json);
    const note = isOldGame(json) ? ` ${GAME_NOTE}` : '';
    const read = (game: Game) => noteCopy(game, { where: 'file', label: file.name, read: true });
    if (games.length !== 1) {
      let kept = 0;
      for (const game of games) {
        const received = await receiveUniverse(game);
        if (received && received.answer !== 'mine') kept++;
        if (received && received.answer !== 'mine' && received.answer !== 'both') read(game);
      }
      notify(`${kept} univers importé${kept > 1 ? 's' : ''} sur ${games.length}.`);
      return;
    }
    const received = await receiveUniverse(games[0]);
    if (!received) return;
    const { game, answer } = received;
    const { id, name } = game.universe;
    if (answer === 'mine') {
      notify(`Ta version de « ${name} » est gardée : rien n'a été importé.`);
      return;
    }
    if (answer !== 'both') read(game);
    const own = pack().data.universe;
    const { campaign } = getState();
    if (id !== own.id) {
      const enter = answer !== 'both' && confirm(`Univers « ${name} » ajouté.\n\nOK : ${campaign ? 'la campagne ouverte' : 'le pack ouvert'} quitte « ${own.name} » pour « ${name} ».\nAnnuler : rien ne change dans ${campaign ? 'la campagne ouverte' : 'le pack ouvert'}.`);
      if (!enter) {
        notify(`Univers « ${name} » ajouté : tu peux y créer un pack.${note}`);
        return;
      }
      enterUniverse(game);
    }
    notify(`Fichier du jeu importé.${note}`);
  } catch (e) {
    notify(e instanceof Error ? e.message : String(e), 'error');
  }
}

/** Keeps the echoes of the current pack in the game, for the packs that follow. */
export function publishPackEchoes(): void {
  const p = pack();
  if (!p.data.echoes.length) {
    notify("Ce pack ne déclare aucun écho.", 'error');
    return;
  }
  store(publishEchoes(getGame(), p.title, p.number, p.data.echoes));
  notify(`Échos de « ${p.title} » ajoutés à la bibliothèque du jeu.`);
}

/** Echoes of other published packs, offered by the Renvoi d'écho. */
export function publishedEchoes(): Game['echoes'] {
  const title = pack().title;
  return getGame().echoes.filter((e) => e.pack !== title);
}

/** A universe that started empty goes back to its empty sheets, not to those of Creuxval. */
const startedBlank = () => pack().data.universe.origin?.kind === 'blank';

/** Puts back the default character flap (undoable; saved in the game like any edit). */
export function resetCharacterFlap(): void {
  const old = pack().characterFlap;
  const flap = startedBlank() ? blankCharacterFlap() : defaultCharacterFlap();
  // Without what the sheet of this game does not have: its own elements are put back from the panel.
  flap.faces[0].blocks = withoutMissing(flap.faces[0].blocks, pack().data);
  // Same sheet and face ids: the view and the overflow measure stay on it.
  flap.id = old.id;
  flap.faces[0].id = old.faces[0].id;
  apply({ ...pack(), characterFlap: flap }, 'game:reset');
  notify('Rabat personnage rétabli (version imprimée par défaut).');
}

/** Puts back the default creation sheet (undoable). */
export function resetCreationSheet(): void {
  const old = pack().creationSheet;
  const sheet = { ...(startedBlank() ? blankCreationSheet() : defaultCreationSheet()), id: old.id };
  sheet.faces.forEach((f, i) => (f.id = old.faces[i]?.id ?? f.id));
  apply({ ...pack(), creationSheet: sheet }, 'game:reset-creation');
  notify('Feuille de création rétablie.');
}

/** The creation sheet a pack still holds becomes the game's (undoable). */
export function moveCreationToGame(sheetId: string): void {
  apply(ops.creationToGame(pack(), sheetId));
  showView({ sheetId: pack().creationSheet.id, view: 0 });
  notify('Feuille de création rangée dans le jeu : elle sert à tous les packs.');
}

// ---- Bibliothèque de modèles ----

export function library(): LibraryItem[] {
  return getGame().library;
}

/** Keeps a component of the pack (enemy, encart) as a model for every pack. */
export function saveBlockToLibrary(blockId: string, name: string): void {
  const loc = ops.findBlock(pack(), blockId);
  if (!loc || !name.trim()) return;
  store({ ...getGame(), library: addToLibrary(library(), blockItem(loc.block, name.trim(), pack())) });
  notify(`« ${name.trim()} » est dans la bibliothèque : disponible dans la palette de tous les packs.`);
}

/** Keeps an encart de défaite of the pack data as a model. */
export function saveDefeatToLibrary(defeatId: string): void {
  const defeat = pack().data.defeats.find((d) => d.id === defeatId);
  if (!defeat) return;
  const item = defeatItem(defeat, pack());
  store({ ...getGame(), library: addToLibrary(library(), item) });
  notify(`Encart « ${item.name} » ajouté à la bibliothèque.`);
}

export function removeFromLibrary(id: string): void {
  store({ ...getGame(), library: library().filter((x) => x.id !== id) });
}

/** Places a component model at a position; returns false when it cannot go there. */
export function placeFromLibrary(id: string, at: InsertPosition): boolean {
  const item = library().find((x) => x.id === id);
  if (item?.kind !== 'block') return false;
  const block = instantiate(item, pack());
  if (!insertBlockAt(block, at)) return false;
  selectBlock(block.id);
  return true;
}

/** Adds an encart de défaite model to the pack data. */
export function addDefeatFromLibrary(id: string): void {
  const item = library().find((x) => x.id === id);
  if (item?.kind !== 'defeat') return;
  const p = pack();
  if (p.data.defeats.some((d) => d.symbol === item.defeat.symbol) && !confirm(`Le pack a déjà un encart ${item.defeat.symbol}. L'ajouter quand même ?`)) return;
  apply({ ...p, data: { ...p.data, defeats: [...p.data.defeats, instantiateDefeat(item, p)] } });
  notify(`Encart « ${item.name} » ajouté aux données du pack.`);
}
