/**
 * Undo history: a list of pack snapshots. Successive edits of the same
 * field within a short delay are merged into one step (typing a sentence
 * is undone at once, not letter by letter).
 */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Key and time of the last edit, to merge typing. */
  lastKey?: string;
  lastTime?: number;
}

export const MERGE_DELAY_MS = 1000;
export const MAX_STEPS = 200;

export function initHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

export function commit<T>(h: History<T>, next: T, key?: string, now = Date.now()): History<T> {
  if (next === h.present) return h;
  const merge = key !== undefined && key === h.lastKey && h.lastTime !== undefined && now - h.lastTime < MERGE_DELAY_MS;
  const past = merge ? h.past : [...h.past, h.present].slice(-MAX_STEPS);
  return { past, present: next, future: [], lastKey: key, lastTime: now };
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}
