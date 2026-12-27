import { createContext, type ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';
import type { CampaignIndex } from '../model/campaign';
import { replacementLines, type FaceDirectory, type ReplacementLine } from '../model/hub';
import { emptyData } from '../model/data';
import { wordsOf } from '../model/universe';
import { technicalSheet, technicalSheetText } from '../model/pack';
import type { Block, Location, NightRow, Pack, PackData, Sheet } from '../model/types';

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
  /** Numéro de pack as printed: « Pack 1 », « Pack 2 · hub », « Expédition 1 ». */
  numberLabel: string;
  title: string;
  synopsis: string;
  /** Text of the Fiche technique, computed. */
  techSheet: string;
  /** Number of days of the pack, computed (Piste de cases « une case par jour »). */
  days: number;
  /** Short name of the hub an expedition leaves from: « Retour à Salicorne ». */
  hubName?: string;
  /** Expedition with replacement sheets: what the return sheet (its first one) tells to replace in the hub. */
  replacements?: { sheetId: string; lines: ReplacementLine[] };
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
  /** The pack's sheets as the hub components name them (Renvoi vers une face, Index des lieux, Calendrier). */
  faces?: FaceDirectory;
  /** Test mode and web export: a Renvoi vers une face opens its face. */
  goto?: (sheetId: string, faceIndex: number) => void;
  /** Campaign played: a renvoi to another pack (Choix d'expédition) opens it. */
  openPack?: (packId: string) => void;
  /** Hub played: the locations still locked, greyed in the Index des lieux. */
  locked?: (location: Location) => boolean;
}

/** The face being drawn: the En-tête de lieu and the Mention de verrou read its sheet and side. */
export const FaceContext = createContext<{ sheet?: Sheet; faceIndex: number }>({ faceIndex: 0 });
export const useFace = () => useContext(FaceContext);

export const RenderContext = createContext<RenderContextValue>({
  numbers: new Map(),
  data: emptyData(),
  nightRows: [],
  pack: { number: 1, numberLabel: 'Pack 1', title: '', synopsis: '', techSheet: '', days: 0 },
  resolveAsset: () => undefined,
});

export const useRender = () => useContext(RenderContext);

/**
 * Numéro de pack as printed. An expedition is numbered among the expeditions
 * of its hub (« Expédition 1 »), when the hub is open; else by its own number.
 */
export function numberLabel(pack: Pack, campaign?: CampaignIndex): string {
  const words = wordsOf(pack.data);
  if (pack.type === 'hub') return `${words.pack} ${pack.number} · ${words.hub}`;
  if (pack.type === 'expedition') {
    const hub = pack.links.hub && campaign?.packs.get(pack.links.hub.pack);
    const rank = hub ? hub.data.expeditions.findIndex((e) => e.pack === pack.id) + 1 : 0;
    return `${words.expedition} ${rank || pack.number}`;
  }
  return `${words.pack} ${pack.number}`;
}

/** The pack sheet as the chemise components read it. */
export function packSheetOf(pack: Pack, campaign?: CampaignIndex): PackSheet {
  const hub = pack.links.hub;
  const open = hub ? campaign?.packs.get(hub.pack) : undefined;
  const hubName = hub ? open?.shortTitle.trim() || open?.title || hub.shortTitle?.trim() || hub.title : undefined;
  const back = pack.sheets.find((s) => s.role === 'return');
  const lines = replacementLines(pack, campaign);
  return {
    number: pack.number,
    numberLabel: numberLabel(pack, campaign),
    title: pack.title,
    synopsis: pack.synopsis,
    techSheet: technicalSheetText(pack),
    days: technicalSheet(pack).days,
    ...(hubName ? { hubName } : {}),
    ...(lines.length && back ? { replacements: { sheetId: back.id, lines } } : {}),
  };
}
