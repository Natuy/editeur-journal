/** File menu actions: new, open, save, import, export, examples — for a pack opened alone or a campaign. */
import { webExporter } from '../export/web';
import { refreshCrossRefs } from '../model/campaign';
import { FILE_VERSION, keepCitedOutcomes } from '../model/file';
import { blankGame, getGame, newGame } from '../model/game';
import { CREUXVAL } from '../model/universe';
import { createPack, PACK_TYPE_LABELS } from '../model/pack';
import type { PackType } from '../model/types';
import { loadExample } from '../samples/creuxval';
import { loadExampleCampaign } from '../samples/campaign';
import { loadPack, notify } from './actions';
import { loadCampaign, markCampaignSaved } from './campaign';
import * as files from './files';
import { receiveCampaignGame, store, useUniverse } from './universe';
import { noteCopy, type Copy } from './universeSaves';
import { saveOnline } from './online';
import { anyDirty, campaignEntries, campaignIndexOf, getState, pack, setState } from './store';

function report(error: unknown): void {
  if (error instanceof DOMException && error.name === 'AbortError') return; // picker closed
  notify(error instanceof Error ? error.message : String(error), 'error');
}

export function confirmDiscard(): boolean {
  return !anyDirty() || confirm('Les modifications non enregistrées seront perdues. Continuer ?');
}

/** Reported once, when a pack made by an older version is opened: it is saved in the new format from then on. */
export function migrationNotice(packs: { migratedFrom?: number; notes?: string[] }[]): string {
  const old = packs.flatMap((p) => (p.migratedFrom === undefined ? [] : [p.migratedFrom]));
  const notes = [...new Set(packs.flatMap((p) => p.notes ?? []))];
  if (!old.length) return '';
  const n = old.length;
  return ` ${n > 1 ? `${n} packs venaient` : 'Ce pack venait'} d'une version précédente de l'éditeur (format ${Math.min(...old)}) : ${
    n > 1 ? 'ils ont été mis' : 'il a été mis'
  } à jour au format ${FILE_VERSION}${notes.length ? '' : `, sans rien changer à ${n > 1 ? 'leur' : 'son'} contenu`}. ${notes.map((x) => `${x} `).join('')}Enregistre pour garder le nouveau format.`;
}

/** `source`: where its game file was read. Gives false when the author gives up, asked about its universe: nothing has changed. */
export async function openCampaign(c: files.LoadedCampaign, source: Pick<Copy, 'where' | 'label'>, folder?: FileSystemDirectoryHandle, from = ''): Promise<boolean> {
  const told = c.game ? await receiveCampaignGame(c.game, c.title) : '';
  if (told === undefined) return false;
  if (c.game) noteCopy(c.game, { ...source, read: true });
  else if (c.packs[0]) useUniverse(c.packs[0].pack.data.universe.id);
  const kept = keepCitedOutcomes(c.packs);
  loadCampaign(c.title, c.packs, folder);
  const migrated = migrationNotice([...c.packs, { notes: kept }]);
  notify(`Campagne « ${c.title} » ouverte${from} : ${c.packs.length} pack${c.packs.length > 1 ? 's' : ''}.${migrated}${c.gameNote ? ` ${c.gameNote}` : ''}${told}`);
  // A migrated pack is not yet saved in the new format.
  if (migrated) setState({ dirty: true });
  return true;
}

/** A new pack in a universe (the current one by default); `newUniverse`: the name of one to create first, as a copy of it or empty. */
export function newPack(type: PackType = 'linear', universeId?: string, newUniverse?: string, blank = false): void {
  if (!confirmDiscard()) return;
  if (universeId) useUniverse(universeId);
  if (newUniverse) store(blank ? blankGame(newUniverse) : newGame(newUniverse));
  loadPack(createPack(type), new Map());
  const { name } = getGame().universe;
  notify(
    newUniverse
      ? blank
        ? `Univers « ${name} » créé vide, avec un premier pack. Commence par déclarer ses « Éléments du joueur », en bas de l'arborescence.`
        : `Univers « ${name} » créé, avec un premier pack. « Univers », en bas de l'arborescence, liste ce qui reste à adapter.`
      : `Nouveau pack créé dans l'univers « ${name} » : ${PACK_TYPE_LABELS[type].toLowerCase()}.`,
  );
}

export async function openExample(): Promise<void> {
  if (!confirmDiscard()) return;
  useUniverse(CREUXVAL);
  const { pack: p, assets } = await loadExample();
  loadPack(p, assets);
  notify('Exemple ouvert : « Le chant sous Creuxval ».');
}

export async function openExampleCampaign(): Promise<void> {
  if (!confirmDiscard()) return;
  useUniverse(CREUXVAL);
  const c = await loadExampleCampaign();
  loadCampaign(c.title, c.packs);
  notify(`Exemple ouvert : la campagne « ${c.title} » (Creuxval, le hub de Salicorne, le Gué-Noir et les Varlet).`);
}

export async function openFolder(): Promise<void> {
  if (!confirmDiscard()) return;
  try {
    const opened = await files.openFolder();
    if (opened.kind === 'campaign') {
      await openCampaign(opened, { where: 'folder', label: opened.folder.name }, opened.folder, ` depuis le dossier « ${opened.folder.name} »`);
      return;
    }
    loadPack(opened.pack, opened.assets, opened.folder);
    notify(`Pack ouvert depuis le dossier « ${opened.folder.name} ».${migrationNotice([opened])}`);
    if (opened.migratedFrom) setState({ dirty: true });
  } catch (e) {
    report(e);
  }
}

/**
 * The packs of the open campaign as they will be saved: the names of their
 * references to the other packs brought up to date. The editor keeps these
 * versions (no undo step: nothing the author typed changes).
 */
export function campaignToSave(): { dir: string; pack: ReturnType<typeof pack>; assets: ReturnType<typeof getState>['assets'] }[] {
  const s = getState();
  const index = campaignIndexOf(s)!;
  const entries = campaignEntries(s).map((e) => {
    const present = refreshCrossRefs(e.history.present, index);
    return present === e.history.present ? e : { ...e, history: { ...e.history, present } };
  });
  const c = s.campaign!;
  setState({ campaign: { ...c, entries }, history: entries[c.current].history });
  return entries.map((e) => ({ dir: e.dir, pack: e.history.present, assets: e.assets }));
}

/** Saves where the pack is: its folder, or online. */
export async function save(chooseAnother = false): Promise<void> {
  if (getState().remote && !chooseAnother) {
    await saveOnline();
    return;
  }
  const campaign = getState().campaign;
  if (!files.canUseFolders()) {
    await exportFile();
    return;
  }
  try {
    if (campaign) {
      const folder = (chooseAnother ? undefined : campaign.folder) ?? (await files.chooseFolder());
      // Removed packs are erased only from the folder that holds them.
      const removed = campaign.folder && (await campaign.folder.isSameEntry(folder)) ? (campaign.removedDirs ?? []) : [];
      const game = getGame();
      await files.saveCampaignToFolder(folder, campaignToSave(), game, removed);
      markCampaignSaved(folder);
      noteCopy(game, { where: 'folder', label: folder.name });
      setState({ remote: undefined });
      const erased = removed.length ? ` ${removed.length > 1 ? `Dossiers effacés : ${removed.map((d) => `« ${d} »`).join(', ')}` : `Dossier « ${removed[0]} » effacé`} (pack supprimé).` : '';
      notify(`Campagne enregistrée dans le dossier « ${folder.name} » (fichier du jeu et un sous-dossier par pack).${erased}`);
      return;
    }
    let folder = chooseAnother ? undefined : getState().folder;
    folder ??= await files.chooseFolder();
    await files.saveToFolder(folder, pack(), getState().assets);
    setState({ folder, remote: undefined, dirty: false });
    notify(`Enregistré dans le dossier « ${folder.name} ».`);
  } catch (e) {
    report(e);
  }
}

export async function importFiles(list: FileList | null): Promise<void> {
  if (!list?.length || !confirmDiscard()) return;
  try {
    const imported = await files.importAny(list);
    if (imported.kind === 'campaign') {
      await openCampaign(imported, { where: 'file', label: list[0].webkitRelativePath ? imported.title : list[0].name }, undefined, ' par import');
      return;
    }
    loadPack(imported.pack, imported.assets);
    notify(`Pack importé.${migrationNotice([imported])}`);
    if (imported.migratedFrom) setState({ dirty: true });
  } catch (e) {
    report(e);
  }
}

/** Downloads the pack shown as a self-contained file (images embedded). */
export async function exportFile(): Promise<void> {
  const campaign = getState().campaign;
  if (campaign) {
    await exportCampaign();
    return;
  }
  try {
    const blob = await files.exportSelfContained(pack(), getState().assets);
    files.download(blob, files.exportName(pack()));
    // Without folders, the download is the save, unless the pack is saved online.
    if (!files.canUseFolders() && !getState().remote) setState({ dirty: false });
    notify('Pack exporté (fichier autonome, images comprises).');
  } catch (e) {
    report(e);
  }
}

/** Downloads only the pack shown, even inside a campaign. */
export async function exportPackFile(): Promise<void> {
  try {
    files.download(await files.exportSelfContained(pack(), getState().assets), files.exportName(pack()));
    notify('Pack exporté seul (fichier autonome, images comprises).');
  } catch (e) {
    report(e);
  }
}

/** Downloads the whole campaign as one self-contained file: game file and every pack, images embedded. */
export async function exportCampaign(): Promise<void> {
  const campaign = getState().campaign;
  if (!campaign) return;
  try {
    const game = getGame();
    const blob = await files.exportCampaignFile(campaign.title, campaignToSave(), game);
    files.download(blob, files.campaignExportName(campaign.title));
    noteCopy(game, { where: 'file', label: files.campaignExportName(campaign.title) });
    if (!files.canUseFolders() && !getState().remote) markCampaignSaved();
    notify('Campagne exportée (un seul fichier : fichier du jeu et tous les packs, images comprises).');
  } catch (e) {
    report(e);
  }
}

/** Version web jouable de la campagne: every pack in one standalone HTML file, a tab per pack. */
export async function exportCampaignWeb(): Promise<void> {
  const campaign = getState().campaign;
  if (!campaign) return;
  try {
    const packs = campaignToSave();
    const texts = await Promise.all(packs.map(async (p) => (await files.exportSelfContained(p.pack, p.assets)).text()));
    const blob = await webExporter.exportCampaignWeb(campaign.title, texts, pack());
    files.download(blob, `${files.campaignExportName(campaign.title).replace(/\.json$/, '')}.html`);
    notify(`Campagne exportée en version web : ${packs.length} packs dans un seul fichier .html, jouable hors ligne.`);
  } catch (e) {
    report(e);
  }
}

/** Version web jouable: one standalone HTML file. */
export async function exportWeb(): Promise<void> {
  try {
    const file = await (await files.exportSelfContained(pack(), getState().assets)).text();
    const blob = await webExporter.exportWeb(pack(), file);
    files.download(blob, files.exportName(pack()).replace(/\.json$/, '.html'));
    notify('Version web exportée : un seul fichier .html, jouable hors ligne.');
  } catch (e) {
    report(e);
  }
}
