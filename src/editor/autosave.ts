/**
 * Automatic save of the working copy in the browser (IndexedDB), so that
 * nothing is lost on reload or crash. Saving to the author's files stays
 * explicit (« Enregistrer »).
 */
import { keepCitedOutcomes, parse, serialize } from '../model/file';
import { makeAsset, type Asset } from './assets';
import type { RemoteLink } from './github';
import { campaignEntries, getState, subscribe, type EditorState } from './store';
import type { Pack } from '../model/types';

const DB = 'editeur-journal';
const STORE = 'autosave';
const KEY = 'current';
const DELAY_MS = 800;

interface SavedPack {
  json: string;
  assets: [string, Blob][];
  dirty: boolean;
}

interface Saved extends SavedPack {
  folder?: FileSystemDirectoryHandle;
  remote?: RemoteLink;
  /** Open campaign: every pack (the one shown is also the main entry). */
  campaign?: { title: string; folder?: FileSystemDirectoryHandle; current: number; entries: (SavedPack & { dir: string })[]; removedDirs?: string[] };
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
  const c = s.campaign;
  const saved: Saved = {
    json: serialize(s.history.present),
    assets: [...s.assets].map(([path, a]) => [path, a.blob]),
    folder: s.folder,
    remote: s.remote,
    dirty: s.dirty,
    ...(c
      ? {
          campaign: {
            title: c.title,
            folder: c.folder,
            current: c.current,
            removedDirs: c.removedDirs,
            entries: campaignEntries(s).map((e) => ({
              dir: e.dir,
              json: serialize(e.history.present),
              assets: [...e.assets].map(([path, a]): [string, Blob] => [path, a.blob]),
              dirty: e.dirty,
            })),
          },
        }
      : {}),
  };
  try {
    await run('readwrite', (store) => store.put(saved, KEY));
  } catch {
    // A folder handle may not be storable in some browsers: keep the content.
    const campaign = saved.campaign && { ...saved.campaign, folder: undefined };
    await run('readwrite', (store) => store.put({ ...saved, folder: undefined, campaign }, KEY));
  }
}

async function assetsOf(list: [string, Blob][]): Promise<Map<string, Asset>> {
  const assets = new Map<string, Asset>();
  for (const [path, blob] of list) assets.set(path, await makeAsset(blob, path));
  return assets;
}

export interface RestoredCampaign {
  title: string;
  folder?: FileSystemDirectoryHandle;
  current: number;
  entries: { dir: string; pack: Pack; assets: Map<string, Asset>; dirty: boolean }[];
  removedDirs?: string[];
}

export interface Restored {
  pack: Pack;
  assets: Map<string, Asset>;
  folder?: FileSystemDirectoryHandle;
  remote?: RemoteLink;
  dirty: boolean;
  campaign?: RestoredCampaign;
  /** What the migration of a content kept by an older version tells the author (see migrationNotice). */
  migrated: { migratedFrom?: number; notes?: string[] }[];
}

export async function restore(): Promise<Restored | undefined> {
  try {
    const saved = await run<Saved | undefined>('readonly', (store) => store.get(KEY));
    if (!saved) return undefined;
    const own = parse(saved.json);
    const restored: Restored = { pack: own.pack, migrated: [own], assets: await assetsOf(saved.assets), folder: saved.folder, remote: saved.remote, dirty: saved.dirty };
    const c = saved.campaign;
    if (c?.entries.length) {
      const entries = [];
      const parsed = c.entries.map((e) => parse(e.json));
      restored.migrated = [...parsed, { notes: keepCitedOutcomes(parsed) }];
      for (const [i, e] of c.entries.entries()) entries.push({ dir: e.dir, pack: parsed[i].pack, assets: await assetsOf(e.assets), dirty: e.dirty });
      restored.campaign = { title: c.title, folder: c.folder, current: Math.min(c.current, entries.length - 1), entries, removedDirs: c.removedDirs };
    }
    return restored;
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
    if (
      s.history.present === last.history.present &&
      s.assets === last.assets &&
      s.folder === last.folder &&
      s.remote === last.remote &&
      s.dirty === last.dirty &&
      s.campaign === last.campaign
    )
      return;
    last = s;
    clearTimeout(timer);
    timer = setTimeout(() => void write(getState()), DELAY_MS);
  });
}
