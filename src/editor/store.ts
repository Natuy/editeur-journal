/**
 * Editor state: a small observable store. The pack lives in an undo
 * history; everything else (selection, format, measures) is view state.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { DEFAULT_FORMAT, type FormatId } from '../config/formats';
import { initHistory, type History } from '../model/history';
import { createPack } from '../model/pack';
import type { Pack } from '../model/types';
import type { OverflowResult } from '../layout/overflow';
import type { AssetMap } from './assets';

export interface ViewRef {
  sheetId: string;
  /** Index of the view in the template layout: a face or an open spread. */
  view: number;
}

export interface Notice {
  kind: 'info' | 'error';
  text: string;
  id: number;
}

export interface EditorState {
  history: History<Pack>;
  assets: AssetMap;
  /** Shown in the centre; undefined shows the pack sheet. */
  view?: ViewRef;
  /** Face receiving insertions when nothing is selected (one of the view). */
  activeFaceId?: string;
  selectedBlockId?: string;
  /** Sheet whose settings are shown when no block is selected. */
  inspectSheetId?: string;
  /** The pack data panel is shown in place of the parameters. */
  dataPanel: boolean;
  formatId: FormatId;
  zoom: number;
  /** Overflow of every face of the pack, by face id. */
  overflow: ReadonlyMap<string, OverflowResult>;
  /** Folder the pack was opened from or saved to (File System Access API). */
  folder?: FileSystemDirectoryHandle;
  /**
   * Increased when the pack changes from outside the fields (undo, redo,
   * opening a pack): fields then reload their value. Fields never reload on
   * their own edits, whose echo can arrive late while typing.
   */
  externalRevision: number;
  /** Pack changed since the last save to a file. */
  dirty: boolean;
  notice?: Notice;
}

let state: EditorState = {
  history: initHistory(createPack()),
  assets: new Map(),
  formatId: DEFAULT_FORMAT,
  zoom: 0.75,
  overflow: new Map(),
  externalRevision: 0,
  dirty: false,
  dataPanel: false,
};

const listeners = new Set<() => void>();

export function getState(): EditorState {
  return state;
}

export function setState(patch: Partial<EditorState> | ((s: EditorState) => Partial<EditorState>)): void {
  const next = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const pack = (): Pack => state.history.present;

/** Subscribes a component to a slice of the state. */
export function useStore<T>(select: (s: EditorState) => T): T {
  const [value, setValue] = useState(() => select(state));
  const selectRef = useRef(select);
  selectRef.current = select;
  useEffect(() => {
    const update = () => setValue(() => selectRef.current(state));
    update();
    return subscribe(update);
  }, []);
  return value;
}
