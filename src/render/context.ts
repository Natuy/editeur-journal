import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { emptyData } from '../model/data';
import type { NightRow, PackData } from '../model/types';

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
  resolveAsset: (path: string) => ResolvedAsset | undefined;
  /** Editor only: the selected block gets a marker attribute (no effect on layout). */
  selectedId?: string;
}

export const RenderContext = createContext<RenderContextValue>({
  numbers: new Map(),
  data: emptyData(),
  nightRows: [],
  resolveAsset: () => undefined,
});

export const useRender = () => useContext(RenderContext);
