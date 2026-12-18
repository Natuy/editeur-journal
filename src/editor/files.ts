/**
 * Opening and saving packs on the author's machine.
 *
 * - Chrome and Edge (File System Access API): a pack is a folder, opened
 *   and saved in place (pack.json + images/).
 * - Every browser: import a folder or a pack.json, export a self-contained
 *   pack.json with the images embedded.
 */
import { PACK_FILE_NAME, parse, serialize, usedImages, type PackFile } from '../model/file';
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
}

/** Builds the pack and its assets from a parsed file and a way to read image files. */
async function load(file: PackFile, readImage: (path: string) => Promise<Blob | undefined>): Promise<LoadedPack> {
  const assets = new Map<string, Asset>();
  const paths = new Set([...usedImages(file.pack), ...Object.keys(file.assets ?? {})]);
  for (const path of paths) {
    const embedded = file.assets?.[path];
    const blob = embedded ? await dataUrlToBlob(embedded) : await readImage(path);
    if (blob) assets.set(path, await makeAsset(blob, path));
  }
  return { pack: file.pack, assets };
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

export async function openFolder(): Promise<LoadedPack & { folder: FileSystemDirectoryHandle }> {
  const folder = await window.showDirectoryPicker!({ id: 'pack', mode: 'readwrite' });
  const json = await fileIn(folder, PACK_FILE_NAME);
  if (!json) throw new Error(`Ce dossier ne contient pas de ${PACK_FILE_NAME}.`);
  const loaded = await load(parse(await json.text()), (path) => fileIn(folder, path));
  return { ...loaded, folder };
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

/** Writes pack.json and the images it uses into the folder. */
export async function saveToFolder(folder: FileSystemDirectoryHandle, pack: Pack, assets: AssetMap): Promise<void> {
  if (!(await ensurePermission(folder as DirectoryHandle, 'readwrite'))) {
    throw new Error("L'éditeur n'a pas le droit d'écrire dans ce dossier.");
  }
  for (const path of usedImages(pack)) {
    const asset = assets.get(path);
    if (asset) await writeFile(folder, path, asset.blob);
  }
  await writeFile(folder, PACK_FILE_NAME, serialize(pack));
}

// ---- Import and export (every browser) ----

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

