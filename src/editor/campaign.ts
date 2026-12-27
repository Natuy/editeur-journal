/**
 * The open campaign in the editor: every pack of the campaign folder, one
 * of them edited at a time. Each pack keeps its own undo history, images and
 * « not saved » state while another one is shown.
 */
import { campaignIndex, packsReferringTo, refreshCrossRefs } from '../model/campaign';
import { characterFlapCopy, creationSheetCopy, getGame, universeCopy } from '../model/game';
import { refreshPlayer } from '../model/player';
import { initHistory } from '../model/history';
import { createPack } from '../model/pack';
import type { Pack, PackType } from '../model/types';
import { revokeAll, type AssetMap } from './assets';
import { notify } from './actions';
import { campaignEntries, getState, setState, type CampaignEntry, type CampaignState } from './store';

export interface CampaignPackToLoad {
  dir: string;
  pack: Pack;
  assets: AssetMap;
}

/** Folder name of a pack in the campaign folder, from its title, not already taken. */
export function packDir(pack: Pick<Pack, 'number' | 'title'>, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  const slug =
    pack.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || `pack-${pack.number}`;
  let dir = slug;
  for (let n = 2; used.has(dir); n++) dir = `${slug}-${n}`;
  return dir;
}

/** Releases the images of the pack shown and of every pack of the campaign. */
export function revokeEverything(): void {
  const s = getState();
  revokeAll(s.assets);
  s.campaign?.entries.forEach((e, i) => i !== s.campaign!.current && revokeAll(e.assets));
}

/**
 * The other packs of the campaign with the universe and the player elements as they are now: their tests show the current
 * names, in test mode too. A campaign has one universe: a pack that comes from another one takes it, and is to be saved.
 */
export function sharePlayer(campaign: CampaignState): CampaignState {
  const { player, universe } = getGame();
  return {
    ...campaign,
    entries: campaign.entries.map((e, i) => {
      if (i === campaign.current) return e;
      const present = e.history.present;
      const data = { ...present.data, universe: structuredClone(universe), player: refreshPlayer(player, present) };
      return { ...e, dirty: e.dirty || present.data.universe.id !== universe.id, history: { ...e.history, present: { ...present, data } } };
    }),
  };
}

/** Shows an entry of the campaign: its history, images and state become the editor's. */
function enter(campaign: CampaignState, index: number, keepPage = false): void {
  const entry = campaign.entries[index];
  // Names of the other packs as they are now (renames), and the common sheets as they are now.
  const index_ = campaignIndex(
    campaign.title,
    campaign.entries.map((e) => e.history.present),
  );
  const refreshed = refreshCrossRefs(entry.history.present, index_);
  const present = {
    ...refreshed,
    data: { ...refreshed.data, universe: universeCopy(), player: refreshPlayer(getGame().player, refreshed) },
    characterFlap: characterFlapCopy(),
    creationSheet: creationSheetCopy(),
  };
  const history = { ...entry.history, present };
  const first = present.sheets[0];
  const s = getState();
  setState({
    campaign: sharePlayer({ ...campaign, current: index }),
    history,
    assets: entry.assets,
    dirty: entry.dirty || refreshed !== entry.history.present,
    folder: undefined,
    externalRevision: s.externalRevision + 1,
    selectedBlockId: undefined,
    inlineEdit: undefined,
    dataPanel: false,
    page: keepPage ? s.page : undefined,
    pane: 'faces',
    view: first ? { sheetId: first.id, view: 0 } : undefined,
    activeFaceId: first?.faces[0]?.id,
    inspectSheetId: first?.id,
  });
}

/** Packs by number; an expedition, numbered in its hub, comes right after it (by its own number if its hub is absent). */
function sortPacks<T extends { pack: Pack }>(packs: T[]): T[] {
  const byNumber = (a: T, b: T) => a.pack.number - b.pack.number || a.pack.title.localeCompare(b.pack.title, 'fr');
  const hubOf = (p: T) => (p.pack.type === 'expedition' ? p.pack.links.hub?.pack : undefined);
  const ids = new Set(packs.map((p) => p.pack.id));
  const out: T[] = [];
  for (const p of packs.filter((p) => !hubOf(p) || !ids.has(hubOf(p)!)).sort(byNumber)) {
    out.push(p);
    out.push(...packs.filter((e) => hubOf(e) === p.pack.id).sort(byNumber));
  }
  return out;
}

/** Opens a campaign (replaces what is open). Packs are listed by number, each expedition after its hub. */
export function loadCampaign(title: string, packs: CampaignPackToLoad[], folder?: FileSystemDirectoryHandle, currentId?: string): void {
  revokeEverything();
  const sorted = sortPacks(packs);
  const entries: CampaignEntry[] = sorted.map((p) => ({ dir: p.dir, history: initHistory(p.pack), assets: p.assets, dirty: false }));
  const current = Math.max(0, sorted.findIndex((p) => p.pack.id === currentId));
  enter({ title, folder, entries, current }, current);
  setState({ dirty: false, remote: undefined });
}

/** Puts back the campaign kept by the automatic save, with each pack's « not saved » state. */
export function restoreCampaign(c: {
  title: string;
  folder?: FileSystemDirectoryHandle;
  current: number;
  entries: (CampaignPackToLoad & { dirty: boolean })[];
  removedDirs?: string[];
}): void {
  revokeEverything();
  const entries: CampaignEntry[] = c.entries.map((e) => ({ dir: e.dir, history: initHistory(e.pack), assets: e.assets, dirty: e.dirty }));
  enter({ title: c.title, folder: c.folder, entries, current: c.current, ...(c.removedDirs?.length ? { removedDirs: c.removedDirs } : {}) }, c.current);
}

/** Shows another pack of the open campaign, without closing anything. */
export function showCampaignPack(index: number): void {
  const s = getState();
  const c = s.campaign;
  if (!c || index === c.current || !c.entries[index]) return;
  enter({ ...c, entries: campaignEntries(s) }, index, true);
}

/** Turns the pack opened alone into a campaign of one pack, to add others to it. */
export function startCampaign(): void {
  const s = getState();
  if (s.campaign) return;
  const p = s.history.present;
  setState({
    campaign: { title: 'Campagne', entries: [{ dir: packDir(p), history: s.history, assets: s.assets, dirty: s.dirty }], current: 0 },
    folder: undefined,
    remote: undefined,
    dirty: true,
  });
  notify('Campagne créée avec ce pack : ajoute les autres packs, puis enregistre-la dans un dossier.');
}

/** Adds a new pack of a type to the open campaign and shows it. An expedition starts from the campaign's hub, if it has only one. */
export function addCampaignPack(type: PackType = 'linear'): void {
  const s = getState();
  const c = s.campaign;
  if (!c) return;
  const entries = campaignEntries(s);
  const pack = createPack(type);
  pack.number = Math.max(0, ...entries.map((e) => e.history.present.number)) + 1;
  const hubs = entries.map((e) => e.history.present).filter((p) => p.type === 'hub');
  if (type === 'expedition' && hubs.length === 1) pack.links = { hub: { pack: hubs[0].id, title: hubs[0].title } };
  const entry: CampaignEntry = { dir: packDir(pack, entries.map((e) => e.dir)), history: initHistory(pack), assets: new Map(), dirty: true };
  enter({ ...c, entries: [...entries, entry] }, entries.length);
  notify(`Pack ${pack.number} ajouté à la campagne.`);
}

/** What removing a pack of the campaign entails, for the confirmation: the other packs that refer to it. */
export function removalOf(index: number): { pack: Pack; referredBy: Pack[]; folder?: string; online?: boolean } | undefined {
  const s = getState();
  const entries = campaignEntries(s);
  const entry = entries[index];
  if (!s.campaign || !entry || entries.length < 2) return undefined;
  const pack = entry.history.present;
  return {
    pack,
    referredBy: packsReferringTo(entries.map((e) => e.history.present), pack.id),
    folder: s.campaign.folder || s.remote ? entry.dir : undefined,
    online: s.remote !== undefined,
  };
}

/**
 * Removes a pack from the open campaign, with its undo history and images
 * (no undo). Its sub-folder is erased from the campaign folder at the next
 * save. References of the other packs to it show as « pack absent ». The
 * last pack of a campaign cannot be removed.
 */
export function removeCampaignPack(index: number): void {
  const s = getState();
  const c = s.campaign;
  const entries = campaignEntries(s);
  const removed = entries[index];
  if (!c || !removed || entries.length < 2) return;
  const rest = entries.filter((_, i) => i !== index);
  const current = c.current === index ? Math.min(index, rest.length - 1) : c.current > index ? c.current - 1 : c.current;
  // Only a folder (on disk or online) the campaign was opened from or saved to holds the pack's sub-folder.
  const stored = c.folder !== undefined || s.remote !== undefined;
  const removedDirs = stored ? [...(c.removedDirs ?? []), removed.dir] : c.removedDirs;
  const campaign: CampaignState = { ...c, entries: rest, current, ...(removedDirs ? { removedDirs } : {}) };
  // Another pack removed: the pack shown stays as it is, view included.
  if (c.current === index) enter(campaign, current);
  else setState({ campaign });
  revokeAll(removed.assets);
  setState({ dirty: true });
  const p = removed.history.present;
  notify(`Pack ${p.number} « ${p.title || 'Sans titre'} » supprimé de la campagne.${stored ? ` Son dossier « ${removed.dir} » sera effacé au prochain enregistrement.` : ''}`);
}

/** Renames the campaign (its folder name when it is saved to a new folder). */
export function renameCampaign(title: string): void {
  const c = getState().campaign;
  if (c && title.trim()) setState({ campaign: { ...c, title: title.trim() }, dirty: true });
}

/** After a save: every pack of the campaign is saved. */
export function markCampaignSaved(folder?: FileSystemDirectoryHandle): void {
  const c = getState().campaign;
  if (!c) return;
  const { removedDirs: _done, ...rest } = c;
  setState({ campaign: { ...rest, folder: folder ?? c.folder, entries: c.entries.map((e) => ({ ...e, dirty: false })) }, dirty: false });
}
