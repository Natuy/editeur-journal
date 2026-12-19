/**
 * The open campaign in the editor: every pack of the campaign folder, one
 * of them edited at a time. Each pack keeps its own undo history, images and
 * « not saved » state while another one is shown.
 */
import { campaignIndex, refreshCrossRefs } from '../model/campaign';
import { characterFlapCopy } from '../model/game';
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

/** Shows an entry of the campaign: its history, images and state become the editor's. */
function enter(campaign: CampaignState, index: number, keepPage = false): void {
  const entry = campaign.entries[index];
  // Names of the other packs as they are now (renames), and the common character flap as it is now.
  const index_ = campaignIndex(
    campaign.title,
    campaign.entries.map((e) => e.history.present),
  );
  const refreshed = refreshCrossRefs(entry.history.present, index_);
  const present = { ...refreshed, characterFlap: characterFlapCopy() };
  const history = { ...entry.history, present };
  const first = present.sheets[0];
  const s = getState();
  setState({
    campaign: { ...campaign, current: index },
    history,
    assets: entry.assets,
    dirty: entry.dirty || refreshed !== entry.history.present,
    folder: undefined,
    externalRevision: s.externalRevision + 1,
    selectedBlockId: undefined,
    inlineEdit: undefined,
    dataPanel: false,
    page: keepPage ? s.page : undefined,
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
  setState({ dirty: false });
}

/** Puts back the campaign kept by the automatic save, with each pack's « not saved » state. */
export function restoreCampaign(c: { title: string; folder?: FileSystemDirectoryHandle; current: number; entries: (CampaignPackToLoad & { dirty: boolean })[] }): void {
  revokeEverything();
  const entries: CampaignEntry[] = c.entries.map((e) => ({ dir: e.dir, history: initHistory(e.pack), assets: e.assets, dirty: e.dirty }));
  enter({ title: c.title, folder: c.folder, entries, current: c.current }, c.current);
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

/** Renames the campaign (its folder name when it is saved to a new folder). */
export function renameCampaign(title: string): void {
  const c = getState().campaign;
  if (c && title.trim()) setState({ campaign: { ...c, title: title.trim() }, dirty: true });
}

/** After a save: every pack of the campaign is saved. */
export function markCampaignSaved(folder?: FileSystemDirectoryHandle): void {
  const c = getState().campaign;
  if (!c) return;
  setState({ campaign: { ...c, folder: folder ?? c.folder, entries: c.entries.map((e) => ({ ...e, dirty: false })) }, dirty: false });
}
