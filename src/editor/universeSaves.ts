/**
 * Where each universe is kept outside this browser: its last known copy (a
 * file, a folder, GitHub) and, for a universe saved online by itself, its
 * folder there. It depends on the machine: kept in the browser's
 * storage, never in the game file.
 */
import type { Game } from '../model/game';
import type { RemoteLink } from './github';
import { setState } from './store';

const KEY = 'editeur-journal/universe-saves';

export interface Copy {
  where: 'file' | 'folder' | 'online';
  /** Name of the file or folder. */
  label: string;
  /** ISO date. */
  date: string;
  /** Read from there, not saved there. */
  read?: boolean;
  /** Fingerprint of what was saved. */
  mark: string;
}

/** The folder of a universe saved online without a campaign. */
export type UniverseLink = RemoteLink & { mark: string };

interface Entry {
  last?: Copy;
  link?: UniverseLink;
}

/** JSON whose keys are sorted; without the ids of the blocks and faces, drawn again at each creation. */
function content(value: unknown, ids = true): string {
  if (Array.isArray(value)) return `[${value.map((v) => content(v, ids)).join()}]`;
  if (!value || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  return `{${Object.entries(value)
    .filter(([k, v]) => v !== undefined && (ids || k !== 'id'))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${JSON.stringify(k)}:${content(v, ids)}`)
    .join()}}`;
}

/** A short print of a universe's content: two universes with the same one say the same thing. */
export function fingerprint(game: Game): string {
  const { characterFlap, creationSheet, ...rest } = game;
  const text = content(rest) + content([characterFlap.faces, creationSheet.template, creationSheet.faces], false);
  // cyrb53: enough to tell two versions apart, and immediate.
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

function readAll(): Record<string, Entry> {
  try {
    return (JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Record<string, Entry> | null) ?? {};
  } catch {
    return {};
  }
}

function update(id: string, patch: Entry | undefined): void {
  const { [id]: old, ...others } = readAll();
  try {
    localStorage.setItem(KEY, JSON.stringify(patch ? { ...others, [id]: { ...old, ...patch } } : others));
  } catch {
    // Without room for it, the universe is only said not to be saved.
  }
  setState((s) => ({ gameRevision: s.gameRevision + 1 }));
}

export const lastCopy = (id: string): Copy | undefined => readAll()[id]?.last;
export const linkOf = (id: string): UniverseLink | undefined => readAll()[id]?.link;

/** Notes that a copy of the universe is outside the browser. One read again unchanged keeps the date of its save. */
export function noteCopy(game: Game, copy: Omit<Copy, 'date' | 'mark'>): void {
  const { id } = game.universe;
  const mark = fingerprint(game);
  if (copy.read && lastCopy(id)?.mark === mark) return;
  update(id, { last: { ...copy, date: new Date().toISOString(), mark } });
}

/** `mark`: of what that folder holds, which may not be what the browser does. */
export const noteLink = (id: string, link: UniverseLink): void => update(id, { link });

export const forgetSaves = (id: string): void => update(id, undefined);

/** Whether the universe, as it is now, exists outside the browser. */
export const isSaved = (game: Game): boolean => lastCopy(game.universe.id)?.mark === fingerprint(game);

const dates = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** « dossier « la-route », 27 décembre 2026 à 10:12 ». */
export function describeCopy(c: Copy): string {
  const where = { file: 'fichier', folder: 'dossier', online: 'GitHub,' }[c.where];
  return `${where} « ${c.label} », ${c.read ? 'ouvert le ' : ''}${dates.format(new Date(c.date))}`;
}
