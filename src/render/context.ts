import { createContext, type ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';
import type { CampaignIndex } from '../model/campaign';
import { emptyData } from '../model/data';
import { technicalSheet, technicalSheetText } from '../model/pack';
import type { Block, NightRow, Pack, PackData } from '../model/types';

/**
 * Editing a text in place (editor canvas only). The editor itself lives in
 * the editor layer: rendering does not depend on the text editor.
 */
export interface InlineEditing {
  /** The text being edited, if any. */
  active?: { blockId: string; path: string };
  /** Shown in place of the text being edited. */
  Editor: (props: { block: Block; path: string; rich: boolean }) => ComponentChildren;
}

/** What the player has ticked, counted or written (test mode and web export). */
export type PlayValue = boolean | number | string;
export interface PlayState {
  get(key: string): PlayValue | undefined;
  set(key: string, value: PlayValue): void;
}

/** What the chemise components read from the pack sheet. */
export interface PackSheet {
  number: number;
  title: string;
  /** « Ordre libre »: what changes when the pack is played second; shown on the defeat face and the enemies that ask for it. */
  freeOrder: string;
  synopsis: string;
  /** Text of the Fiche technique, computed. */
  techSheet: string;
  /** Number of days of the pack, computed (Piste de cases « une case par jour »). */
  days: number;
}

/** How an image path of the pack is displayed. */
export interface ResolvedAsset {
  /** Object or data URL, for <img>. */
  url: string;
  /** Raw SVG markup, for inline drawing. */
  svg?: string;
}

export interface RenderContextValue {
  /** Step numbers, computed over the whole pack. */
  numbers: Map<string, number>;
  /** Pack data, read by the components that point to it. */
  data: PackData;
  /** Common night rows of the pack. */
  nightRows: NightRow[];
  /** The pack sheet, read by the chemise components (number, title, synopsis, technical sheet). */
  pack: PackSheet;
  resolveAsset: (path: string) => ResolvedAsset | undefined;
  /** Editor only: the selected block gets a marker attribute (no effect on layout). */
  selectedId?: string;
  /** The other packs of the campaign, read by references to them; undefined: the pack is opened alone. */
  campaign?: CampaignIndex;
  /** Editor only: references to an absent pack, or to an element it no longer declares, are marked (no effect on layout). */
  markRefs?: boolean;
  /** Editor canvas only: texts can be edited in place. */
  edit?: InlineEditing;
  /** Test mode and web export: boxes, counters and free texts can be played. */
  play?: PlayState;
}

export const RenderContext = createContext<RenderContextValue>({
  numbers: new Map(),
  data: emptyData(),
  nightRows: [],
  pack: { number: 1, title: '', freeOrder: '', synopsis: '', techSheet: '', days: 0 },
  resolveAsset: () => undefined,
});

export const useRender = () => useContext(RenderContext);

/** The pack sheet as the chemise components read it. */
export function packSheetOf(pack: Pack): PackSheet {
  return { number: pack.number, title: pack.title, freeOrder: pack.freeOrder, synopsis: pack.synopsis, techSheet: technicalSheetText(pack), days: technicalSheet(pack).days };
}
