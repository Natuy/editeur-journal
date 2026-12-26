/**
 * The game in the editor: loaded from the browser's storage at start, saved
 * whenever the character flap, the creation sheet or the player elements held by the current pack change (edit, undo,
 * redo), exported and imported as its own file.
 */
import { defaultCharacterFlap, defaultCreationSheet, GAME_NOTE, getGame, isOldGame, parseGame, publishEchoes, serializeGame, setGame, type Game } from '../model/game';
import { apply, insertBlockAt, notify, selectBlock, showView } from './actions';
import { addToLibrary, blockItem, defeatItem, instantiate, instantiateDefeat, type LibraryItem } from '../model/library';
import * as ops from '../model/pack';
import { refreshPlayer, withoutMissing } from '../model/player';
import type { InsertPosition } from '../model/pack';
import { sharePlayer } from './campaign';
import { download } from './files';
import { getState, pack, setState, subscribe } from './store';

const KEY = 'editeur-journal/game';

/** Loads the saved game, if any. Call before restoring or opening a pack. Returns what its migration tells the author. */
export function loadSavedGame(): string {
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

function store(game: Game): void {
  setGame(game);
  setState((s) => ({ gameRevision: s.gameRevision + 1 }));
  try {
    localStorage.setItem(KEY, serializeGame(game));
  } catch {
    notify("Le fichier du jeu (fiche du joueur, rabat personnage, feuille de création) n'a pas pu être enregistré dans le navigateur.", 'error');
  }
}

/** Takes the game file of an opened campaign as the current game. Call before showing its packs. */
export function adoptGame(game: Game): void {
  store(game);
}

/** Saves the common sheets each time the pack's copy of them changes. */
export function startGameSave(): void {
  let last = { flap: pack().characterFlap, creation: pack().creationSheet, elements: pack().data.player };
  subscribe(() => {
    const { characterFlap: flap, creationSheet: creation, data } = getState().history.present;
    const elements = data.player;
    if (flap === last.flap && creation === last.creation && elements === last.elements) return;
    last = { flap, creation, elements };
    // An absent element belongs to another game.
    const player = elements.filter((e) => !e.absent);
    const game = getGame();
    if (JSON.stringify([flap, creation, player]) === JSON.stringify([game.characterFlap, game.creationSheet, game.player])) return;
    store({ ...game, player: structuredClone(player), characterFlap: structuredClone(flap), creationSheet: structuredClone(creation) });
    const { campaign } = getState();
    if (campaign && JSON.stringify(player) !== JSON.stringify(game.player)) setState({ campaign: sharePlayer(campaign) });
  });
}

export function exportGame(): void {
  download(new Blob([serializeGame(getGame())], { type: 'application/json' }), 'jeu.json');
  notify('Fichier du jeu exporté (éléments du joueur, rabat personnage, feuille de création et échos publiés).');
}

export async function importGame(list: FileList | null): Promise<void> {
  const file = list?.[0];
  if (!file) return;
  try {
    const json = await file.text();
    const game = parseGame(json);
    store(game);
    const p = pack();
    apply({ ...p, data: { ...p.data, player: refreshPlayer(game.player, p) }, characterFlap: structuredClone(game.characterFlap), creationSheet: structuredClone(game.creationSheet) });
    notify(`Fichier du jeu importé.${isOldGame(json) ? ` ${GAME_NOTE}` : ''}`);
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

/** Puts back the default character flap (undoable; saved in the game like any edit). */
export function resetCharacterFlap(): void {
  const old = pack().characterFlap;
  const flap = defaultCharacterFlap();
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
  const sheet = { ...defaultCreationSheet(), id: old.id };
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
