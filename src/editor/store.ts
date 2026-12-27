/**
 * Editor state: a small observable store. The pack lives in an undo
 * history; everything else (selection, format, measures) is view state.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { campaignIndex, type CampaignIndex } from '../model/campaign';
import { initHistory, type History } from '../model/history';
import { createPack } from '../model/pack';
import type { Pack } from '../model/types';
import type { OverflowResult } from '../layout/overflow';
import type { AssetMap } from './assets';
import { isCompact } from './compact';
import type { RemoteLink } from './github';
import type { OnlineDialog } from './online';
import type { UniverseQuestion } from './universe';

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

/** A pack of the open campaign, as it was left when another pack was shown. */
export interface CampaignEntry {
  /** Its sub-folder in the campaign folder. */
  dir: string;
  history: History<Pack>;
  assets: AssetMap;
  dirty: boolean;
}

/**
 * The open campaign: every pack of the campaign folder. The pack being
 * edited lives in the editor state (history, assets, dirty); its entry is
 * brought up to date when another pack is shown or the campaign is saved.
 */
export interface CampaignState {
  /** Name of the campaign: its folder. */
  title: string;
  folder?: FileSystemDirectoryHandle;
  entries: CampaignEntry[];
  /** Index in `entries` of the pack being edited. */
  current: number;
  /** Sub-folders of packs removed from the campaign: erased from its folder at the next save. */
  removedDirs?: string[];
}

/** Compact layout: the pane shown, the others being hidden. */
export type Pane = 'tree' | 'faces' | 'panel';

export interface EditorState {
  history: History<Pack>;
  /** Open campaign; undefined: a pack opened alone. */
  campaign?: CampaignState;
  assets: AssetMap;
  /** Shown in the centre; undefined shows the pack sheet. */
  view?: ViewRef;
  /** Face receiving insertions when nothing is selected (one of the view). */
  activeFaceId?: string;
  selectedBlockId?: string;
  /** Text edited in place on the face: block, path of the parameter, and where it was double-clicked. */
  inlineEdit?: { blockId: string; path: string; x: number; y: number };
  /** Sheet whose settings are shown when no block is selected. */
  inspectSheetId?: string;
  /** The pack data panel is shown in place of the parameters. */
  /** Data panel shown: the pack's data, or the player elements. */
  dataPanel: boolean | 'player' | 'universe';
  /** Generated page shown in the centre in place of the faces. */
  page?: 'map' | 'checks' | 'play' | 'landmarks' | 'text' | 'balance' | 'universes';
  /** Scale of the faces; « fit »: as large as the centre's width allows. */
  zoom: number | 'fit';
  /** « Ajouter une feuille » is open. */
  addingSheet: boolean;
  /** The component palette is open, in place of the tree. */
  paletteOpen: boolean;
  /** The « Outils » section of the tree (generated pages) is unfolded. */
  toolsOpen: boolean;
  /** Pane shown by the compact layout (phone); without effect when the three columns are shown. */
  pane: Pane;
  /** The tree column is folded to a thin strip. */
  treeCollapsed: boolean;
  /** Width of the parameter column, px (screen layout). */
  panelWidth: number;
  /** Overflow of every face of the pack, by face id. */
  overflow: ReadonlyMap<string, OverflowResult>;
  /** Height taken by every block, margins included, mm, by block id (writing aid). */
  blockSizes: ReadonlyMap<string, number>;
  /** Folder the pack was opened from or saved to (File System Access API). */
  folder?: FileSystemDirectoryHandle;
  /** Where the pack or the campaign is stored online; it then has no folder. */
  remote?: RemoteLink;
  /** Step of the online storage shown in a dialog. */
  online?: OnlineDialog;
  /** A universe arrives and another version of it is already here: what the author is asked. */
  universeQuestion?: UniverseQuestion;
  /**
   * Increased when the pack changes from outside the fields (undo, redo,
   * opening a pack): fields then reload their value. Fields never reload on
   * their own edits, whose echo can arrive late while typing.
   */
  externalRevision: number;
  /** Increased when the game file changes (library, published echoes): its views reload. */
  gameRevision: number;
  /** Pack changed since the last save to a file. */
  dirty: boolean;
  notice?: Notice;
}

/** Screen layout kept by the browser between sessions. */
const LAYOUT_KEY = 'editeur-journal/layout';
export const PANEL_WIDTH = { min: 300, max: 900, default: 360 };

type Layout = Pick<EditorState, 'treeCollapsed' | 'panelWidth' | 'zoom' | 'paletteOpen' | 'toolsOpen'>;
const DEFAULT_LAYOUT: Layout = { treeCollapsed: false, panelWidth: PANEL_WIDTH.default, zoom: 'fit', paletteOpen: false, toolsOpen: false };

function readLayout(): Layout {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(LAYOUT_KEY) ?? '{}');
    const width = Number(saved.panelWidth);
    const zoom = saved.zoom === 'fit' || [0.5, 0.75, 1].includes(saved.zoom) ? saved.zoom : DEFAULT_LAYOUT.zoom;
    return {
      treeCollapsed: saved.treeCollapsed === true,
      panelWidth: Number.isFinite(width) ? Math.min(PANEL_WIDTH.max, Math.max(PANEL_WIDTH.min, width)) : PANEL_WIDTH.default,
      zoom,
      paletteOpen: saved.paletteOpen === true,
      toolsOpen: saved.toolsOpen === true,
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function saveLayout(): void {
  try {
    const { treeCollapsed, panelWidth, zoom, paletteOpen, toolsOpen } = state;
    localStorage.setItem(LAYOUT_KEY, JSON.stringify({ treeCollapsed, panelWidth, zoom, paletteOpen, toolsOpen }));
  } catch {
    // Layout is a comfort: nothing to report.
  }
}

let state: EditorState = {
  history: initHistory(createPack()),
  assets: new Map(),
  ...readLayout(),
  // The palette covers the faces in the compact layout: never at start.
  ...(isCompact() ? { paletteOpen: false } : {}),
  pane: 'faces',
  overflow: new Map(),
  blockSizes: new Map(),
  externalRevision: 0,
  gameRevision: 0,
  dirty: false,
  dataPanel: false,
  addingSheet: false,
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

/** The open campaign's entries with the pack being edited as it is now. */
export function campaignEntries(s: EditorState = state): CampaignEntry[] {
  const c = s.campaign;
  if (!c) return [];
  return c.entries.map((e, i) => (i === c.current ? { ...e, history: s.history, assets: s.assets, dirty: s.dirty } : e));
}

let indexCache: { campaign: CampaignState; present: Pack; index: CampaignIndex } | undefined;

/**
 * The packs of the open campaign as references read them, the pack being
 * edited included as it is now; undefined when the pack is opened alone.
 */
export function campaignIndexOf(s: EditorState = state): CampaignIndex | undefined {
  const c = s.campaign;
  if (!c) return undefined;
  if (indexCache?.campaign === c && indexCache.present === s.history.present) return indexCache.index;
  const index = campaignIndex(
    c.title,
    c.entries.map((e, i) => (i === c.current ? s.history.present : e.history.present)),
  );
  indexCache = { campaign: c, present: s.history.present, index };
  return index;
}

/** Something of the pack, or of another pack of the campaign, is not saved to a file yet. */
export const anyDirty = (s: EditorState = state): boolean => s.dirty || (s.campaign?.entries.some((e, i) => i !== s.campaign!.current && e.dirty) ?? false);

/** Subscribes a component to a slice of the state. */
export function useStore<T>(select: (s: EditorState) => T): T {
  // Read again at each render: a component that starts selecting something else (the size of another block) never shows the previous one.
  const value = select(state);
  const [, render] = useState({});
  const latest = useRef({ select, value });
  latest.current = { select, value };
  useEffect(() => {
    const update = () => {
      if (!Object.is(latest.current.select(state), latest.current.value)) render({});
    };
    update();
    return subscribe(update);
  }, []);
  return value;
}
