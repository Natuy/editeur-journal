/**
 * Opening and saving packs on the author's machine.
 *
 * - Chrome and Edge (File System Access API): a pack is a folder, opened
 *   and saved in place (pack.json + images/).
 * - Every browser: import a folder or a pack.json, export a self-contained
 *   pack.json with the images embedded.
 */
import { PACK_FILE_NAME, parse, serialize, toFile, usedImages, type PackFile } from '../model/file';
import { parseGame, serializeGame, type Game } from '../model/game';
import type { Pack } from '../model/types';
import { blobToDataUrl, dataUrlToBlob, imageType, makeAsset, type Asset, type AssetMap } from './assets';

type PermissionMode = { mode: 'read' | 'readwrite' };
interface DirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission?(opts: PermissionMode): Promise<PermissionState>;
  requestPermission?(opts: PermissionMode): Promise<PermissionState>;
}
declare global {
  interface Window {
    showDirectoryPicker?(opts?: { id?: string; mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>;
  }
}

export const canUseFolders = (): boolean => typeof window.showDirectoryPicker === 'function';

export interface LoadedPack {
  pack: Pack;
  assets: Map<string, Asset>;
  /** Older schema version the pack was migrated from, to report once. */
  migratedFrom?: number;
}

/** Builds the pack and its assets from a parsed file and a way to read image files. */
async function load(file: PackFile & { migratedFrom?: number }, readImage: (path: string) => Promise<Blob | undefined>): Promise<LoadedPack> {
  const assets = new Map<string, Asset>();
  const paths = new Set([...usedImages(file.pack), ...Object.keys(file.assets ?? {})]);
  for (const path of paths) {
    const embedded = file.assets?.[path];
    const blob = embedded ? await dataUrlToBlob(embedded) : await readImage(path);
    if (blob) assets.set(path, await makeAsset(blob, path));
  }
  return file.migratedFrom ? { pack: file.pack, assets, migratedFrom: file.migratedFrom } : { pack: file.pack, assets };
}

// ---- Campaigns ----

/**
 * A campaign on disk: a folder holding the game file and one sub-folder per
 * pack (pack.json + images/), as in:
 *   ma-campagne/jeu.json
 *   ma-campagne/le-chant-sous-creuxval/pack.json
 *   ma-campagne/salicorne/pack.json
 */
export const GAME_FILE_NAME = 'jeu.json';
export const CAMPAIGN_FILE_KIND = 'editeur-journal/campaign';
export const CAMPAIGN_FILE_VERSION = 1;

export interface LoadedCampaign {
  title: string;
  packs: (LoadedPack & { dir: string })[];
  /** The campaign's game file, if it has one. */
  game?: Game;
}

// ---- Folders (Chrome, Edge) ----

async function ensurePermission(handle: DirectoryHandle, mode: 'read' | 'readwrite'): Promise<boolean> {
  if (!handle.queryPermission || !handle.requestPermission) return true;
  if ((await handle.queryPermission({ mode })) === 'granted') return true;
  return (await handle.requestPermission({ mode })) === 'granted';
}

async function fileIn(dir: FileSystemDirectoryHandle, path: string): Promise<File | undefined> {
  const parts = path.split('/').filter(Boolean);
  try {
    let current = dir;
    for (const part of parts.slice(0, -1)) current = await current.getDirectoryHandle(part);
    return await (await current.getFileHandle(parts[parts.length - 1])).getFile();
  } catch {
    return undefined;
  }
}

async function packInFolder(folder: FileSystemDirectoryHandle): Promise<LoadedPack | undefined> {
  const json = await fileIn(folder, PACK_FILE_NAME);
  return json ? load(parse(await json.text()), (path) => fileIn(folder, path)) : undefined;
}

type Iterable = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle> };

/** Reads a campaign folder: its game file and every sub-folder that holds a pack. */
async function campaignInFolder(folder: FileSystemDirectoryHandle): Promise<LoadedCampaign> {
  const packs: LoadedCampaign['packs'] = [];
  for await (const handle of (folder as Iterable).values()) {
    if (handle.kind !== 'directory') continue;
    const loaded = await packInFolder(handle as FileSystemDirectoryHandle);
    if (loaded) packs.push({ ...loaded, dir: handle.name });
  }
  const gameFile = await fileIn(folder, GAME_FILE_NAME);
  return { title: folder.name, packs, ...(gameFile ? { game: parseGame(await gameFile.text()) } : {}) };
}

export type OpenedFolder =
  | ({ kind: 'pack'; folder: FileSystemDirectoryHandle } & LoadedPack)
  | ({ kind: 'campaign'; folder: FileSystemDirectoryHandle } & LoadedCampaign);

/** Opens a pack folder (with a pack.json) or a campaign folder (with packs in sub-folders). */
export async function openFolder(): Promise<OpenedFolder> {
  const folder = await window.showDirectoryPicker!({ id: 'pack', mode: 'readwrite' });
  const loaded = await packInFolder(folder);
  if (loaded) return { kind: 'pack', folder, ...loaded };
  const campaign = await campaignInFolder(folder);
  if (!campaign.packs.length) throw new Error(`Ce dossier ne contient ni ${PACK_FILE_NAME} ni sous-dossier de pack.`);
  return { kind: 'campaign', folder, ...campaign };
}

export async function chooseFolder(): Promise<FileSystemDirectoryHandle> {
  return window.showDirectoryPicker!({ id: 'pack', mode: 'readwrite' });
}

async function writeFile(dir: FileSystemDirectoryHandle, path: string, data: Blob | string): Promise<void> {
  const parts = path.split('/').filter(Boolean);
  let current = dir;
  for (const part of parts.slice(0, -1)) current = await current.getDirectoryHandle(part, { create: true });
  const writable = await (await current.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
  await writable.write(data);
  await writable.close();
}

async function writePack(folder: FileSystemDirectoryHandle, pack: Pack, assets: AssetMap): Promise<void> {
  for (const path of usedImages(pack)) {
    const asset = assets.get(path);
    if (asset) await writeFile(folder, path, asset.blob);
  }
  await writeFile(folder, PACK_FILE_NAME, serialize(pack));
}

async function canWrite(folder: FileSystemDirectoryHandle): Promise<void> {
  if (!(await ensurePermission(folder as DirectoryHandle, 'readwrite'))) {
    throw new Error("L'éditeur n'a pas le droit d'écrire dans ce dossier.");
  }
}

/** Writes pack.json and the images it uses into the folder. */
export async function saveToFolder(folder: FileSystemDirectoryHandle, pack: Pack, assets: AssetMap): Promise<void> {
  await canWrite(folder);
  await writePack(folder, pack, assets);
}

/** Writes the game file and every pack in its sub-folder. */
export async function saveCampaignToFolder(
  folder: FileSystemDirectoryHandle,
  packs: { dir: string; pack: Pack; assets: AssetMap }[],
  game: Game,
  removedDirs: string[] = [],
): Promise<void> {
  await canWrite(folder);
  // Sub-folders of packs removed from the campaign, before writing (a new pack may take the same name).
  for (const dir of removedDirs) {
    try {
      await folder.removeEntry(dir, { recursive: true });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e;
    }
  }
  await writeFile(folder, GAME_FILE_NAME, serializeGame(game));
  for (const p of packs) await writePack(await folder.getDirectoryHandle(p.dir, { create: true }), p.pack, p.assets);
}

// ---- Import and export (every browser) ----

/** What an import gave: a pack, or a campaign (a campaign folder or a campaign file). */
export type Imported = ({ kind: 'pack' } & LoadedPack) | ({ kind: 'campaign' } & LoadedCampaign);

/**
 * Import from the files of an <input type="file" webkitdirectory> or a
 * single file: a pack folder or pack.json, a campaign folder (packs in
 * sub-folders) or a self-contained campaign file.
 */
export async function importAny(files: FileList | File[]): Promise<Imported> {
  const list = [...files];
  const rel = (f: File) => (f.webkitRelativePath || f.name).split('/');
  // A campaign folder: pack.json files one level down (« campagne/creuxval/pack.json »).
  const nested = list.filter((f) => rel(f).length === 3 && rel(f)[2] === PACK_FILE_NAME);
  if (nested.length && !list.some((f) => rel(f).length === 2 && rel(f)[1] === PACK_FILE_NAME)) {
    const title = rel(nested[0])[0];
    const packs: LoadedCampaign['packs'] = [];
    for (const json of nested) {
      const dir = rel(json)[1];
      const inDir = list.filter((f) => rel(f)[1] === dir && rel(f).length > 2);
      packs.push({ ...(await importFiles(inDir.map((f) => withPath(f, rel(f).slice(1).join('/'))))), dir });
    }
    const gameFile = list.find((f) => rel(f).length === 2 && rel(f)[1] === GAME_FILE_NAME);
    return { kind: 'campaign', title, packs, ...(gameFile ? { game: parseGame(await gameFile.text()) } : {}) };
  }
  if (list.length === 1 && list[0].name.endsWith('.json')) {
    const text = await list[0].text();
    if (text.includes(`"${CAMPAIGN_FILE_KIND}"`)) return { kind: 'campaign', ...(await parseCampaignFile(text)) };
  }
  return { kind: 'pack', ...(await importFiles(list)) };
}

/** A File seen under another relative path (folder import of a pack inside a campaign). */
function withPath(file: File, path: string): File {
  return Object.defineProperty(file, 'webkitRelativePath', { value: path, configurable: true });
}

/** Import from the files of an <input type="file" webkitdirectory> or a single pack.json. */
export async function importFiles(files: FileList | File[]): Promise<LoadedPack> {
  const list = [...files];
  const byPath = new Map<string, File>();
  for (const f of list) {
    // In a folder import, paths start with the folder name: « mon-pack/images/a.svg ».
    const rel = (f.webkitRelativePath || f.name).split('/');
    byPath.set((rel.length > 1 ? rel.slice(1) : rel).join('/'), f);
  }
  const json = byPath.get(PACK_FILE_NAME) ?? list.find((f) => f.name.endsWith('.json'));
  if (!json) throw new Error(`Aucun fichier ${PACK_FILE_NAME} trouvé.`);
  return load(parse(await json.text()), async (path) => {
    const file = byPath.get(path);
    return file && (file.type ? file : new Blob([file], { type: imageType(path) }));
  });
}

/** Self-contained pack file: images embedded as data URLs. */
export async function exportSelfContained(pack: Pack, assets: AssetMap): Promise<Blob> {
  const embedded: Record<string, string> = {};
  for (const path of usedImages(pack)) {
    const asset = assets.get(path);
    if (asset) embedded[path] = await blobToDataUrl(asset.blob);
  }
  return new Blob([serialize(pack, embedded)], { type: 'application/json' });
}

/** Self-contained campaign file: the game file and every pack, images embedded. */
export async function exportCampaignFile(title: string, packs: { dir: string; pack: Pack; assets: AssetMap }[], game: Game): Promise<Blob> {
  const files = [];
  for (const p of packs) {
    const embedded: Record<string, string> = {};
    for (const path of usedImages(p.pack)) {
      const asset = p.assets.get(path);
      if (asset) embedded[path] = await blobToDataUrl(asset.blob);
    }
    files.push({ dir: p.dir, file: toFile(p.pack, embedded) });
  }
  const json = JSON.stringify({ kind: CAMPAIGN_FILE_KIND, version: CAMPAIGN_FILE_VERSION, title, game, packs: files }, null, 2) + '\n';
  return new Blob([json], { type: 'application/json' });
}

export async function parseCampaignFile(text: string): Promise<LoadedCampaign> {
  let data: { kind?: string; version?: number; title?: string; game?: unknown; packs?: { dir: string; file: unknown }[] };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Ce fichier n'est pas un JSON valide.");
  }
  if (data?.kind !== CAMPAIGN_FILE_KIND || !Array.isArray(data.packs)) throw new Error("Ce fichier n'est pas une campagne.");
  if ((data.version ?? 1) > CAMPAIGN_FILE_VERSION) throw new Error("Cette campagne vient d'une version plus récente de l'éditeur.");
  const packs: LoadedCampaign['packs'] = [];
  for (const p of data.packs) packs.push({ ...(await load(parse(JSON.stringify(p.file)), async () => undefined)), dir: p.dir });
  const game = data.game ? parseGame(JSON.stringify({ kind: 'editeur-journal/game', version: 1, game: data.game })) : undefined;
  return { title: data.title || 'Campagne', packs, ...(game ? { game } : {}) };
}

export function campaignExportName(title: string): string {
  const slug = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return `campagne-${slug || 'sans-titre'}.json`;
}

export function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportName(pack: Pack): string {
  const slug = pack.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return `pack-${pack.number}-${slug || 'sans-titre'}.json`;
}

