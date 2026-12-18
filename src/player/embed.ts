/** The pack as embedded in a web export: the pack file (images included) and the character flap. */
import type { Sheet } from '../model/types';

export interface Embedded {
  /** A self-contained pack file (pack.json with its images as data URLs). */
  file: string;
  /** The game's character flap, which pack files leave out. */
  characterFlap: Sheet;
}

/** JSON safe inside a <script> element. */
export function embedJson(value: Embedded): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function readEmbedded(text: string): Embedded | undefined {
  if (!text.trim()) return undefined;
  try {
    const value = JSON.parse(text) as Embedded;
    return typeof value.file === 'string' && value.characterFlap ? value : undefined;
  } catch {
    return undefined;
  }
}
