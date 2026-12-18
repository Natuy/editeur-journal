import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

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
  resolveAsset: (path: string) => ResolvedAsset | undefined;
  /** Editor only: the selected block gets a marker attribute (no effect on layout). */
  selectedId?: string;
}

export const RenderContext = createContext<RenderContextValue>({
  numbers: new Map(),
  resolveAsset: () => undefined,
});

export const useRender = () => useContext(RenderContext);
