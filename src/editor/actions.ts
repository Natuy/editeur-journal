/**
 * Editor actions. Every change of the pack goes through `apply`, which
 * checks the placement rules, records the undo step and marks the pack dirty.
 */
import { useUniverseOf } from './universe';
import { followCombat } from '../model/balance';
import { adaptToPlayer, groupCopy, playerElement, PLAYER_KIND_LABELS, freeName, withoutMissing } from '../model/player';
import { declareEnemy } from '../model/enemies';
import { TEMPLATES, type FormatId } from '../config/formats';
import type { SheetChoice } from '../model/sheetChoices';
import { CATALOG } from '../model/catalog';
import { commit, initHistory, redo as redoHistory, undo as undoHistory } from '../model/history';
import * as ops from '../model/pack';
import { allowedTypes, checkFace, surfaceOf } from '../model/placement';
import { correctQuantity, writeEffects, type QuantityPlace } from '../model/effectText';
import { newId } from '../model/ids';
import { linkBlock, linkData, refIndex } from '../model/refs';
import { setText, type TextEntry, type TextValue } from '../model/texts';
import type { Block, BlockType, DataRef, Effect, FightLink, Pack, PackData, PackType, PlayerElement, PlayerElementKind, ReplacementCondition, SheetRole, TemplateId, Universe } from '../model/types';
import type { DataKind } from '../model/data';
import { revokeAll, type AssetMap } from './assets';
import { campaignIndexOf, getState, pack, PANEL_WIDTH, saveLayout, setState, type Pane, type ViewRef } from './store';

let noticeId = 0;
export function notify(text: string, kind: 'info' | 'error' = 'info'): void {
  setState({ notice: { text, kind, id: ++noticeId } });
}

function issueCount(p: Pack): number {
  let n = 0;
  for (const sheet of ops.allSheets(p)) sheet.faces.forEach((face, i) => (n += checkFace(face, surfaceOf(sheet, i)).length));
  return n;
}

/**
 * Applies a new version of the pack. Refused (returns false) if it breaks a
 * placement rule that held before. `key` merges quick edits of one field.
 */
export function apply(next: Pack, key?: string): boolean {
  const current = pack();
  if (next === current) return true;
  if (issueCount(next) > issueCount(current)) {
    const before = new Set(ops.allSheets(current).flatMap((s) => s.faces.flatMap((f, fi) => checkFace(f, surfaceOf(s, fi)).map((i) => i.message))));
    const msg = ops
      .allSheets(next)
      .flatMap((s) => s.faces.flatMap((f, fi) => checkFace(f, surfaceOf(s, fi))))
      .find((i) => !before.has(i.message))?.message;
    notify(msg ?? 'Cette opération enfreint une règle de placement.', 'error');
    return false;
  }
  setState((s) => ({ history: commit(s.history, next, key), dirty: true }));
  return true;
}

export function undo(): void {
  setState((s) => ({ history: undoHistory(s.history), dirty: true, externalRevision: s.externalRevision + 1 }));
  fixSelection();
}

export function redo(): void {
  setState((s) => ({ history: redoHistory(s.history), dirty: true, externalRevision: s.externalRevision + 1 }));
  fixSelection();
}

/** Drops a selection or view that no longer exists (after undo, delete…). */
function fixSelection(): void {
  const { selectedBlockId, view, inspectSheetId } = getState();
  const p = pack();
  const patch: Partial<ReturnType<typeof getState>> = {};
  if (selectedBlockId && !ops.findBlock(p, selectedBlockId)) patch.selectedBlockId = undefined;
  if (view && !ops.allSheets(p).some((s) => s.id === view.sheetId)) patch.view = undefined;
  if (inspectSheetId && !ops.allSheets(p).some((s) => s.id === inspectSheetId)) patch.inspectSheetId = undefined;
  if (Object.keys(patch).length) setState(patch);
}

/** Replaces the whole pack (new, opened, imported), opened alone: starts a new history and closes the campaign. */
export function loadPack(next: Pack, assets: AssetMap, folder?: FileSystemDirectoryHandle): void {
  revokeAll(getState().assets);
  const c = getState().campaign;
  c?.entries.forEach((e, i) => i !== c.current && revokeAll(e.assets));
  const first = next.sheets[0];
  useUniverseOf(next);
  setState({
    campaign: undefined,
    externalRevision: getState().externalRevision + 1,
    history: initHistory(next),
    assets,
    folder,
    remote: undefined,
    dirty: false,
    selectedBlockId: undefined,
    dataPanel: false,
    page: undefined,
    pane: 'faces',
    view: first ? { sheetId: first.id, view: 0 } : undefined,
    activeFaceId: first?.faces[0]?.id,
    inspectSheetId: first?.id,
  });
}

// ---- Views and selection ----

/** Compact layout: shows another pane; the palette, which covers the faces, closes. */
export function showPane(pane: Pane): void {
  setState({ pane, paletteOpen: false });
}

/** Face indexes shown by each view of a template: [[0], [1, 2], [3]] for a double sheet. */
export function viewFaces(template: TemplateId): number[][] {
  let i = 0;
  return TEMPLATES[template].layout.map((entry) => (Array.isArray(entry) ? entry.map(() => i++) : [i++]));
}

export function viewLabel(template: TemplateId, view: number): string {
  const entry = TEMPLATES[template].layout[view];
  return Array.isArray(entry) ? `Faces ${entry.map((e) => e.replace(/^\D+/, '')).join('–')}` : entry;
}

export function showView(view: ViewRef): void {
  const sheet = ops.allSheets(pack()).find((s) => s.id === view.sheetId);
  if (!sheet) return;
  const faceIndex = viewFaces(sheet.template)[view.view][0];
  setState({ view, activeFaceId: sheet.faces[faceIndex].id, selectedBlockId: undefined, inspectSheetId: sheet.id, dataPanel: false, page: undefined, pane: 'faces' });
}

/** Shows a face of a sheet (the view that holds it). */
export function showFace(sheetId: string, faceIndex: number): void {
  const sheet = ops.allSheets(pack()).find((s) => s.id === sheetId);
  if (!sheet) return;
  showView({ sheetId, view: Math.max(0, viewFaces(sheet.template).findIndex((faces) => faces.includes(faceIndex))) });
  setState({ activeFaceId: sheet.faces[faceIndex]?.id });
}

/** Carte des étapes, Contrôles or the test mode, in the centre. */
export function showPage(page: 'map' | 'checks' | 'play' | 'landmarks' | 'text' | 'balance'): void {
  setState({ page, selectedBlockId: undefined, inlineEdit: undefined, pane: 'faces' });
}

export function showPack(): void {
  setState({ view: undefined, selectedBlockId: undefined, inspectSheetId: undefined, dataPanel: false, page: undefined, pane: 'panel' });
}

/** The « Éléments du joueur » panel, next to the character flap it describes. */
export function showPlayer(): void {
  setState({ selectedBlockId: undefined, dataPanel: 'player', page: undefined, pane: 'panel', view: { sheetId: pack().characterFlap.id, view: 0 }, activeFaceId: pack().characterFlap.faces[0].id });
}

/** The « Univers » panel; the page shown stays, to see its colours and words change. */
export function showUniverse(): void {
  setState({ selectedBlockId: undefined, dataPanel: 'universe', page: undefined, pane: 'panel' });
}

export function showData(): void {
  // The data panel lives in the parameter column, hidden on the generated pages: back to the faces.
  setState({ selectedBlockId: undefined, dataPanel: true, page: undefined, pane: 'panel' });
}

export function selectBlock(id: string | undefined): void {
  if (!id) {
    setState({ selectedBlockId: undefined });
    return;
  }
  const loc = ops.findBlock(pack(), id);
  if (!loc) return;
  const views = viewFaces(loc.sheet.template);
  const view = views.findIndex((faces) => faces.includes(loc.faceIndex));
  setState({
    selectedBlockId: id,
    dataPanel: false,
    page: undefined,
    activeFaceId: loc.face.id,
    inspectSheetId: loc.sheet.id,
    view: { sheetId: loc.sheet.id, view },
  });
}

/** Starts editing a text on the face, at the point double-clicked. */
export function startInlineEdit(blockId: string, path: string, x: number, y: number): void {
  if (getState().selectedBlockId !== blockId) selectBlock(blockId);
  setState({ inlineEdit: { blockId, path, x, y } });
}

/** Ends the in-place edit; the panel's fields reload what was typed. */
export function endInlineEdit(): void {
  if (!getState().inlineEdit) return;
  setState((s) => ({ inlineEdit: undefined, externalRevision: s.externalRevision + 1 }));
}

export function setActiveFace(faceId: string): void {
  setState({ activeFaceId: faceId, selectedBlockId: undefined });
}

/** Page format of the pack (saved with it, can be undone). */
export function setFormat(formatId: FormatId): void {
  apply(ops.updatePack(pack(), { format: formatId }), 'pack:format');
}

export function toggleTree(): void {
  setState((s) => ({ treeCollapsed: !s.treeCollapsed }));
  saveLayout();
}

export function setPanelWidth(width: number, save = false): void {
  setState({ panelWidth: Math.round(Math.min(PANEL_WIDTH.max, Math.max(PANEL_WIDTH.min, width))) });
  if (save) saveLayout();
}

export function setZoom(zoom: number | 'fit'): void {
  setState({ zoom });
  saveLayout();
}

// ---- Blocks ----

/**
 * Where a new block of this type goes, given the selection:
 * - inside the selected container if it accepts the type;
 * - otherwise after the selected block (or its container), on the same level;
 * - otherwise at the end of the active face, before a trailing turn hint.
 * A turn hint always goes last; a night list right after an end banner.
 */
export function insertionPoint(type: BlockType, into: boolean): ops.InsertPosition | undefined {
  const { selectedBlockId, activeFaceId } = getState();
  const p = pack();
  const loc = selectedBlockId ? ops.findBlock(p, selectedBlockId) : undefined;

  if (loc && into) {
    if (!CATALOG[loc.block.type].accepts?.includes(type)) return undefined;
    return { faceId: loc.face.id, parentId: loc.block.id, index: loc.block.children?.length ?? 0 };
  }
  if (loc?.parent) {
    if (!CATALOG[loc.parent.type].accepts?.includes(type)) {
      // Not a child type: goes after the container (or its own container).
      const outer = ops.findBlock(p, loc.parent.id)!;
      if (outer.parent && CATALOG[outer.parent.type].accepts?.includes(type)) {
        return { faceId: loc.face.id, parentId: outer.parent.id, index: outer.index + 1 };
      }
      const top = ops.topBlock(p, loc.parent.id)!;
      const topIndex = loc.face.blocks.findIndex((b) => b.id === top.id);
      return clampToFace(loc.face.blocks, type, { faceId: loc.face.id, index: topIndex + 1 });
    }
    return { faceId: loc.face.id, parentId: loc.parent.id, index: loc.index + 1 };
  }
  const faceId = loc?.face.id ?? activeFaceId;
  const found = faceId ? ops.findFace(p, faceId) : undefined;
  if (!found) return undefined;
  const index = loc ? loc.index + 1 : found.face.blocks.length;
  return clampToFace(found.face.blocks, type, { faceId: found.face.id, index });
}

function clampToFace(blocks: Block[], type: BlockType, at: ops.InsertPosition): ops.InsertPosition {
  if (type === 'turnHint') return { ...at, index: blocks.length };
  const last = blocks[blocks.length - 1];
  if (last?.type === 'turnHint' && at.index >= blocks.length) return { ...at, index: blocks.length - 1 };
  return at;
}

export function insert(type: BlockType, into = false): void {
  const at = insertionPoint(type, into);
  if (!at) {
    notify(`Impossible de placer « ${CATALOG[type].label} » ici.`, 'error');
    return;
  }
  const block = newBlock(type);
  if (apply(ops.insertBlock(pack(), block, at))) selectBlock(block.id);
}

/** A new component, its sample texts and its fight made for the character sheet of this game. */
const newBlock = (type: BlockType): Block => adaptToPlayer([ops.createBlock(type)], pack().data)[0];

/** Inserts a new block at an explicit position (drop from the palette), if allowed there. */
export function insertAt(type: BlockType, at: ops.InsertPosition): boolean {
  const block = newBlock(type);
  if (!insertBlockAt(block, at)) return false;
  selectBlock(block.id);
  return true;
}

/** Inserts a given block (a library model) at a position, if allowed there. */
export function insertBlockAt(block: Block, at: ops.InsertPosition): boolean {
  if (!validAt(block.type, at)) {
    notify(`Impossible de placer « ${CATALOG[block.type].label} » ici.`, 'error');
    return false;
  }
  return apply(ops.insertBlock(pack(), block, at));
}

/** Where a drop lands, shown on the face before the author lets go. */
export interface DropTarget {
  at: ops.InsertPosition;
  /** Block the indicator is drawn on; none: at the end of the face. */
  blockId?: string;
  where: 'before' | 'after' | 'into';
}

/**
 * Position of a block dropped on a face, from the block under the pointer
 * (innermost first) and which half of it the pointer is in: into that block
 * if it accepts the type, else before or after it, else the same around
 * its container, and so on up to the face. Over empty space: end of the face.
 * `movedId`: the block is already in the pack; positions are counted without it.
 */
export function dropTarget(type: BlockType, faceId: string, chain: { id: string; after: boolean }[], movedId?: string): DropTarget | undefined {
  // A block dropped on itself stays where it is.
  if (movedId && chain.some((c) => c.id === movedId)) return undefined;
  const p = movedId ? ops.removeBlock(pack(), movedId) : pack();
  const valid = (at: ops.InsertPosition) => (movedId ? canMove(movedId, at) : validAt(type, at));
  const found = ops.findFace(p, faceId);
  if (!found) return undefined;
  for (const { id, after } of chain) {
    const loc = ops.findBlock(p, id);
    if (!loc || loc.face.id !== faceId) continue;
    if (CATALOG[loc.block.type].accepts?.includes(type)) {
      const at = { faceId, parentId: loc.block.id, index: loc.block.children?.length ?? 0 };
      if (valid(at)) return marked(p, at);
    }
    const index = loc.index + (after ? 1 : 0);
    const at = loc.parent ? { faceId, parentId: loc.parent.id, index } : clampToFace(loc.face.blocks, type, { faceId, index });
    if (valid(at)) return marked(p, at);
  }
  const at = clampToFace(found.face.blocks, type, { faceId, index: found.face.blocks.length });
  return valid(at) ? marked(p, at) : undefined;
}

/** The drop indicator of a position: before the block it precedes, after the last one, or into an empty container. */
function marked(p: Pack, at: ops.InsertPosition): DropTarget {
  const list = at.parentId ? (ops.findBlock(p, at.parentId)?.block.children ?? []) : (ops.findFace(p, at.faceId)?.face.blocks ?? []);
  if (at.index < list.length) return { at, blockId: list[at.index].id, where: 'before' };
  if (list.length) return { at, blockId: list[list.length - 1].id, where: 'after' };
  return { at, blockId: at.parentId, where: 'into' };
}

/** Whether a block of the pack can move to this position (counted without it) without breaking a rule. */
function canMove(id: string, at: ops.InsertPosition): boolean {
  const current = pack();
  const block = ops.findBlock(current, id)?.block;
  const found = ops.findFace(current, at.faceId);
  if (!block || !found) return false;
  const parent = at.parentId ? ops.findBlock(current, at.parentId)?.block : undefined;
  if (!allowedTypes(surfaceOf(found.sheet, found.faceIndex), parent).includes(block.type)) return false;
  return issueCount(ops.moveBlockTo(current, id, at)) <= issueCount(current);
}

/** Moves a block dropped on a face (position counted without it), and selects it. */
export function moveBlockTo(id: string, at: ops.InsertPosition): void {
  const loc = ops.findBlock(pack(), id);
  if (!loc) return;
  const same = loc.face.id === at.faceId && loc.parent?.id === at.parentId && loc.index === at.index;
  if (same || apply(ops.moveBlockTo(pack(), id, at))) selectBlock(id);
}

/** Changes parameters of a block; the « §N » and « jour N » written in its texts become renvois. */
export function updateBlock(id: string, patch: Record<string, unknown>, field: string): void {
  let next = linkRefs(ops.updateParams(pack(), id, patch), id);
  // The declared fight of an enemy follows its text.
  const before = ops.findBlock(pack(), id)?.block;
  const after = ops.findBlock(next, id)?.block;
  if (before?.type === 'enemy' && after?.type === 'enemy') {
    const follow = followCombat(before, after, pack().data);
    if (Object.keys(follow).length) next = ops.updateParams(next, id, follow);
  }
  apply(next, `${id}:${field}`);
}

/**
 * Bloc ennemi: its card becomes an enemy of the pack data, and the block a
 * renvoi to it (a later change of the enemy shows in every block naming it).
 */
export function declareEnemyOfBlock(id: string): void {
  const p = pack();
  const loc = ops.findBlock(p, id);
  if (loc?.block.type !== 'enemy' || loc.block.params.enemy) return;
  const enemy = declareEnemy(loc.block.params, ops.newId());
  const next = ops.updateParams({ ...p, data: { ...p.data, enemies: [...p.data.enemies, enemy] } }, id, { enemy: enemy.id, name: '' });
  apply(next, `${id}:declare`);
  notify(`« ${enemy.name} » est déclaré dans les données du pack : ce bloc y renvoie.`);
}

/** Bloc ennemi copied from the library: becomes a renvoi to the declared enemy of the same name. */
export function linkEnemyOfBlock(id: string, enemyId: string): void {
  apply(ops.updateParams(pack(), id, { enemy: enemyId, name: '' }), `${id}:link`);
}

/** The pack with the written renvois of one block linked. */
function linkRefs(p: Pack, id: string): Pack {
  const loc = ops.findBlock(p, id);
  if (!loc) return p;
  const linked = linkBlock(loc.block, refIndex(p));
  return linked === loc.block ? p : ops.replaceBlock(p, linked);
}

export function removeSelected(): void {
  const id = getState().selectedBlockId;
  if (!id) return;
  const loc = ops.findBlock(pack(), id);
  if (!loc) return;
  const next = loc.list[loc.index + 1] ?? loc.list[loc.index - 1] ?? loc.parent;
  if (apply(ops.removeBlock(pack(), id))) setState({ selectedBlockId: next?.id });
}

export function duplicateSelected(): void {
  const id = getState().selectedBlockId;
  if (!id) return;
  const { pack: next, id: copyId } = ops.duplicateBlock(pack(), id);
  if (apply(next)) selectBlock(copyId);
}

export function moveSelected(delta: -1 | 1): void {
  const id = getState().selectedBlockId;
  if (id) apply(ops.moveBlock(pack(), id, delta));
}

/** Selects the block before or after the selected one, in reading order on the faces shown. */
export function selectNeighbour(delta: -1 | 1): void {
  const { selectedBlockId, view } = getState();
  const sheet = view && ops.allSheets(pack()).find((s) => s.id === view.sheetId);
  if (!sheet || !selectedBlockId) return;
  const ids: string[] = [];
  const walk = (blocks: Block[]) => blocks.forEach((b) => (ids.push(b.id), walk(b.children ?? [])));
  for (const i of viewFaces(sheet.template)[view.view] ?? []) walk(sheet.faces[i].blocks);
  const at = ids.indexOf(selectedBlockId);
  if (at >= 0 && ids[at + delta]) selectBlock(ids[at + delta]);
}

// ---- Sheets and pack ----

/** Adds the sheet picked in « Ajouter une feuille », with what it declares in the pack data, and shows it. */
export function addChosenSheet(choice: SheetChoice): void {
  const { pack: next, sheet } = choice.add(pack());
  if (apply(next)) showView({ sheetId: sheet.id, view: 0 });
}

export function setSheetItem(sheetId: string, item: string): void {
  apply(ops.updateSheet(pack(), sheetId, { item }));
}

/** Location of the hub a replacement sheet is for; its number and name are kept, for when the hub is absent. */
export function setReplacedLocation(sheetId: string, item: string): void {
  const hub = pack().links.hub;
  const location = hub ? campaignIndexOf()?.packs.get(hub.pack)?.data.locations.find((l) => l.id === item) : undefined;
  apply(ops.updateSheet(pack(), sheetId, { item, location: location && ops.replacedLocation(location) }));
}

export function setReplacementCondition(sheetId: string, condition: ReplacementCondition | undefined): void {
  apply(ops.updateSheet(pack(), sheetId, { condition }));
}

export function setSheetName(sheetId: string, name: string): void {
  apply(ops.updateSheet(pack(), sheetId, { name }), `${sheetId}:name`);
}

/** Changes the pack's type: the chemise takes its template; refused if a face would break a placement rule. */
export function setPackType(type: PackType): void {
  if (apply(ops.setPackType(pack(), type), 'pack:type')) notify(`Type du pack : ${ops.PACK_TYPE_LABELS[type].toLowerCase()}.`);
}

export function removeSheet(sheetId: string): void {
  if (apply(ops.removeSheet(pack(), sheetId))) {
    const first = pack().sheets[0];
    if (first) showView({ sheetId: first.id, view: 0 });
    else showPack();
  }
}

export function moveSheet(sheetId: string, toIndex: number): void {
  apply(ops.moveSheet(pack(), sheetId, toIndex));
}

/** Changes a sheet's role; a role with a fixed number of faces is refused on a sheet of the other template. */
export function setSheetRole(sheetId: string, role: SheetRole): void {
  const sheet = pack().sheets.find((s) => s.id === sheetId);
  if (!sheet) return;
  const templates = ops.ROLE_TEMPLATES[role] ?? [];
  if (!templates.includes(sheet.template)) {
    notify(`Une ${ops.ROLE_LABELS[role]?.toLowerCase()} a ${role === 'return' ? '4 faces (feuille double page)' : '2 faces (feuille simple page)'} : ajoute une nouvelle feuille de ce rôle.`, 'error');
    return;
  }
  apply(ops.updateSheet(pack(), sheetId, { role }));
}

export function setSheetDays(sheetId: string, days: number[]): void {
  apply(ops.updateSheet(pack(), sheetId, { days }), `${sheetId}:days`);
}

export function updatePack(patch: Parameters<typeof ops.updatePack>[1], field: string): void {
  apply(ops.updatePack(pack(), patch), `pack:${field}`);
}

/** Whether a block of this type can be inserted at the current position without breaking a rule. */
export function canInsert(type: BlockType, into: boolean): boolean {
  const at = insertionPoint(type, into);
  return !!at && validAt(type, at);
}

/** Whether a block of this type can go at this position without breaking a rule. */
export function validAt(type: BlockType, at: ops.InsertPosition): boolean {
  const current = pack();
  const found = ops.findFace(current, at.faceId);
  if (!found) return false;
  const parent = at.parentId ? ops.findBlock(current, at.parentId)?.block : undefined;
  if (!allowedTypes(surfaceOf(found.sheet, found.faceIndex), parent).includes(type)) return false;
  return issueCount(ops.insertBlock(current, ops.createBlock(type), at)) <= issueCount(current);
}

// ---- Pack data and effects ----

/** Changes the player elements: they belong to the game, and are saved in its file. */
export function updateUniverse(patch: Partial<Universe>, field: string): void {
  const p = pack();
  apply({ ...p, data: { ...p.data, universe: { ...p.data.universe, ...patch } } }, `universe:${field}`);
}

export function updatePlayer(player: PlayerElement[], field: string): void {
  const p = pack();
  apply({ ...p, data: { ...p.data, player } }, `player:${field}`);
}

/** Removes an element, with the flap components that show it and the rules of the others that point to it. */
export function removePlayerElement(id: string): void {
  const p = pack();
  const freeRules = (e: PlayerElement) => (e.maxOf === id || e.overflow === id ? { ...e, maxOf: e.maxOf === id ? '' : e.maxOf, overflow: e.overflow === id ? '' : e.overflow } : e);
  const player = p.data.player
    .filter((e) => e.id !== id)
    .map((e) => freeRules(e.members ? { ...e, members: e.members.map(freeRules) } : e));
  const data = { ...p.data, player };
  const characterFlap = { ...p.characterFlap, faces: p.characterFlap.faces.map((f) => ({ ...f, blocks: withoutMissing(f.blocks, data) })) };
  apply({ ...p, data, characterFlap });
}

/** What a new element starts with, besides its name. */
const NEW_ELEMENT: Partial<Record<PlayerElementKind, (player: PlayerElement[]) => Partial<PlayerElement>>> = {
  gauge: () => ({ max: 10, start: 10 }),
  group: () => ({ members: [playerElement('boxes', 'Talent', { start: 1, test: true })], copies: [groupCopy('Premier membre'), groupCopy()] }),
  slot: (player) => ({ group: player.find((e) => e.kind === 'group')?.id ?? '', holder: '' }),
};

export function addPlayerElement(kind: PlayerElementKind): string {
  const { player } = pack().data;
  const names: Record<PlayerElementKind, string> = { value: 'Nouvelle valeur', gauge: 'Nouvelle jauge', boxes: 'Nouveau bloc de cases', check: 'Nouvelle case', group: 'Nouveau groupe', slot: 'Nouvel emplacement' };
  const element = playerElement(kind, freeName(player, names[kind]), NEW_ELEMENT[kind]?.(player));
  // One undo step each, even for two elements added in a row.
  updatePlayer([...player, element], `add:${element.id}`);
  notify(`${PLAYER_KIND_LABELS[kind]} ajoutée à la fiche : donne-lui un nom.`.replace(/(Bloc de cases|Groupe|Emplacement) ajoutée/, '$1 ajouté'));
  return element.id;
}

/** Puts the component that shows an element at the end of the character flap. */
export function placeElement(id: string): void {
  const p = pack();
  const element = p.data.player.find((e) => e.id === id);
  if (!element) return;
  const at = { faceId: p.characterFlap.faces[0].id, index: p.characterFlap.faces[0].blocks.length };
  const block =
    element.kind === 'group'
      ? ops.createBlock('groupSheet', { group: id })
      : element.kind === 'slot'
        ? ops.createBlock('slot', { slot: id, label: '' })
        : element.kind === 'boxes'
      ? ops.createBlock('track', { track: id, label: '' })
      : element.kind === 'check'
        ? ops.createBlock('checkbox', { ref: { kind: 'element', id }, label: '' })
        : ops.createBlock('counter', { resource: id, label: '', max: element.kind === 'gauge' && !element.maxOf ? element.max : null });
  if (apply(ops.insertBlock(p, block, at))) notify(`« ${element.name} » placé à la fin du rabat personnage : fais-le glisser où tu veux.`);
}

export function updateData<K extends DataKind>(kind: K, items: PackData[K], field: string): void {
  if (kind === 'expeditions') {
    // An expedition keeps the title of its pack, shown when that pack is absent.
    const index = campaignIndexOf();
    items = (items as PackData['expeditions']).map((e) => ({ ...e, title: index?.packs.get(e.pack)?.title ?? e.title })) as PackData[K];
  }
  const next = ops.updateData(pack(), kind, items);
  const data = linkData(next.data, refIndex(next));
  apply(data === next.data ? next : { ...next, data }, `data:${field}`);
}

/** Declares a repère (from the « @ » menu) and returns its reference. */
export function createLandmark(name: string): DataRef {
  const p = pack();
  const landmark = { id: newId(), name, reminder: '', removable: false };
  apply(ops.updateData(p, 'landmarks', [...p.data.landmarks, landmark]));
  notify(`Repère déclaré : ${name}`);
  return { kind: 'landmark', id: landmark.id };
}

export function setEffects(id: string, effects: Effect[], field: string): void {
  apply(ops.setEffects(pack(), id, effects), `${id}:effects:${field}`);
}

export function setOptionEffects(id: string, option: number, effects: Effect[], field: string): void {
  apply(ops.setOptionEffects(pack(), id, option, effects), `${id}:options:${option}:effects:${field}`);
}

/** Says whether an option of a Choix leads to a fight. */
export function setOptionFight(id: string, option: number, enemy: string, link: FightLink | undefined): void {
  apply(ops.setOptionFight(pack(), id, option, enemy, link));
}

/** The effects of a block, or of one option of a Choix. */
export function effectsAt(id: string, option?: number): Effect[] {
  const block = ops.findBlock(pack(), id)?.block;
  return (option === undefined ? block?.effects : block?.type === 'choice' ? block.params.options[option]?.effects : undefined) ?? [];
}

/** Declares effects read in the text, or corrected from it, in one undo step; the fields reload. */
export function declareEffects(id: string, option: number | undefined, effects: Effect[]): void {
  if (apply(option === undefined ? ops.setEffects(pack(), id, effects) : ops.setOptionEffects(pack(), id, option, effects))) reloadFields();
}

/** Sets aside a difference between the text and the effects; without key, shows again those set aside. */
export function dismissDifference(id: string, option: number | undefined, key?: string): void {
  const block = ops.findBlock(pack(), id)?.block;
  const holder = option === undefined ? block : block?.type === 'choice' ? block.params.options[option] : undefined;
  if (holder) apply(ops.setDismissed(pack(), id, option, key ? [...(holder.dismissed ?? []), key] : []));
}

/** Writes in the text effects declared first. */
export function writeEffectsInText(id: string, option: number | undefined, effects: Effect[]): void {
  if (apply(writeEffects(pack(), id, option, effects, campaignIndexOf()))) reloadFields();
}

/** Puts the declared quantity in the text. */
export function correctTextQuantity(at: QuantityPlace, quantity: string): void {
  if (apply(correctQuantity(pack(), at, quantity))) reloadFields();
}

function reloadFields(): void {
  setState((s) => ({ externalRevision: s.externalRevision + 1 }));
}

export function moveEffectToOption(id: string, option: number, effectIndex: number): void {
  apply(ops.moveEffectToOption(pack(), id, option, effectIndex));
}

export function setNightRows(rows: Pack['nightRows'], field: string): void {
  apply(ops.updatePack(pack(), { nightRows: rows }), `pack:nightRows:${field}`);
}

/** Leaves a generated page (test mode): back to the faces. */
export function closePage(): void {
  setState({ page: undefined });
}

/**
 * Changes several texts in one step (Rechercher et remplacer, typography
 * pass): one undo puts them all back. The « §N » and « jour N » written in
 * the new texts become renvois, as when typed.
 */
export function replaceTexts(changes: { entry: Pick<TextEntry, 'owner' | 'path'>; value: TextValue }[]): boolean {
  if (!changes.length) return false;
  let next = pack();
  for (const c of changes) next = setText(next, c.entry, c.value);
  const index = refIndex(next);
  for (const id of new Set(changes.flatMap((c) => (c.entry.owner.kind === 'block' ? [c.entry.owner.id] : [])))) {
    const loc = ops.findBlock(next, id);
    const linked = loc && linkBlock(loc.block, index);
    if (loc && linked !== loc.block) next = ops.replaceBlock(next, linked!);
  }
  next = { ...next, data: linkData(next.data, index) };
  if (!apply(next)) return false;
  setState((s) => ({ externalRevision: s.externalRevision + 1 }));
  return true;
}

/** Opens or closes the component palette, in place of the tree. */
export function togglePalette(): void {
  setState((s) => ({ paletteOpen: !s.paletteOpen }));
  saveLayout();
}

/** Unfolds or folds the « Outils » section of the tree. */
export function setToolsOpen(open: boolean): void {
  setState({ toolsOpen: open });
  saveLayout();
}
