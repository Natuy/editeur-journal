import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { emptyData } from '../model/data';
import { technicalSheetText } from '../model/pack';
import type { NightRow, Pack, PackData } from '../model/types';

/** What the chemise components read from the pack sheet. */
export interface PackSheet {
  number: number;
  title: string;
  synopsis: string;
  /** Text of the Fiche technique, computed. */
  techSheet: string;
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
}

export const RenderContext = createContext<RenderContextValue>({
  numbers: new Map(),
  data: emptyData(),
  nightRows: [],
  pack: { number: 1, title: '', synopsis: '', techSheet: '' },
  resolveAsset: () => undefined,
});

export const useRender = () => useContext(RenderContext);

/** The pack sheet as the chemise components read it. */
export function packSheetOf(pack: Pack): PackSheet {
  return { number: pack.number, title: pack.title, synopsis: pack.synopsis, techSheet: technicalSheetText(pack) };
}
