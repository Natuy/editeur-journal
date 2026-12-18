/** File menu actions: new, open, save, import, export, example. */
import { webExporter } from '../export/web';
import { createPack } from '../model/pack';
import { loadExample } from '../samples/creuxval';
import { loadPack, notify } from './actions';
import * as files from './files';
import { getState, pack, setState } from './store';

function report(error: unknown): void {
  if (error instanceof DOMException && error.name === 'AbortError') return; // picker closed
  notify(error instanceof Error ? error.message : String(error), 'error');
}

function confirmDiscard(): boolean {
  return !getState().dirty || confirm('Les modifications non enregistrées seront perdues. Continuer ?');
}

export function newPack(): void {
  if (!confirmDiscard()) return;
  loadPack(createPack(), new Map());
  notify('Nouveau pack créé.');
}

export async function openExample(): Promise<void> {
  if (!confirmDiscard()) return;
  const { pack: p, assets } = await loadExample();
  loadPack(p, assets);
  notify('Exemple ouvert : « Le chant sous Creuxval ».');
}

export async function openFolder(): Promise<void> {
  if (!confirmDiscard()) return;
  try {
    const { pack: p, assets, folder } = await files.openFolder();
    loadPack(p, assets, folder);
    notify(`Pack ouvert depuis le dossier « ${folder.name} ».`);
  } catch (e) {
    report(e);
  }
}

export async function save(chooseAnother = false): Promise<void> {
  if (!files.canUseFolders()) {
    await exportFile();
    return;
  }
  try {
    let folder = chooseAnother ? undefined : getState().folder;
    folder ??= await files.chooseFolder();
    await files.saveToFolder(folder, pack(), getState().assets);
    setState({ folder, dirty: false });
    notify(`Enregistré dans le dossier « ${folder.name} ».`);
  } catch (e) {
    report(e);
  }
}

export async function importFiles(list: FileList | null): Promise<void> {
  if (!list?.length || !confirmDiscard()) return;
  try {
    const { pack: p, assets } = await files.importFiles(list);
    loadPack(p, assets);
    notify('Pack importé.');
  } catch (e) {
    report(e);
  }
}

export async function exportFile(): Promise<void> {
  try {
    const blob = await files.exportSelfContained(pack(), getState().assets);
    files.download(blob, files.exportName(pack()));
    if (!files.canUseFolders()) setState({ dirty: false });
    notify('Pack exporté (fichier autonome, images comprises).');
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
