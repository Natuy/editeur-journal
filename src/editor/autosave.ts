/**
 * Automatic save of the working copy in the browser (IndexedDB), so that
 * nothing is lost on reload or crash. Saving to the author's files stays
 * explicit (« Enregistrer »).
 */
import { parse, serialize } from '../model/file';
import { makeAsset, type Asset } from './assets';
import { getState, subscribe, type EditorState } from './store';
import type { Pack } from '../model/types';

const DB = 'editeur-journal';
const STORE = 'autosave';
const KEY = 'current';
const DELAY_MS = 800;

interface Saved {
  json: string;
  assets: [string, Blob][];
  folder?: FileSystemDirectoryHandle;
  dirty: boolean;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function write(s: EditorState): Promise<void> {
  const saved: Saved = {
    json: serialize(s.history.present),
    assets: [...s.assets].map(([path, a]) => [path, a.blob]),
    folder: s.folder,
    dirty: s.dirty,
  };
  try {
    await run('readwrite', (store) => store.put(saved, KEY));
  } catch {
    // A folder handle may not be storable in some browsers: keep the content.
    await run('readwrite', (store) => store.put({ ...saved, folder: undefined }, KEY));
  }
}

export interface Restored {
  pack: Pack;
  assets: Map<string, Asset>;
  folder?: FileSystemDirectoryHandle;
  dirty: boolean;
}

export async function restore(): Promise<Restored | undefined> {
  try {
    const saved = await run<Saved | undefined>('readonly', (store) => store.get(KEY));
    if (!saved) return undefined;
    const assets = new Map<string, Asset>();
    for (const [path, blob] of saved.assets) assets.set(path, await makeAsset(blob, path));
    return { pack: parse(saved.json).pack, assets, folder: saved.folder, dirty: saved.dirty };
  } catch {
    return undefined;
  }
}

/** Saves after each change of the pack, its images or its folder. */
export function startAutosave(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = getState();
  subscribe(() => {
    const s = getState();
    if (s.history.present === last.history.present && s.assets === last.assets && s.folder === last.folder && s.dirty === last.dirty) return;
    last = s;
    clearTimeout(timer);
    timer = setTimeout(() => void write(getState()), DELAY_MS);
  });
}
