/**
 * What a web export embeds: one pack, or every pack of a campaign, each as
 * a self-contained pack file (pack.json with its images as data URLs), and
 * the game's character flap, which pack files leave out.
 */
import type { PlayerElement, Sheet, Universe } from '../model/types';

export interface Embedded {
  /** One pack: its self-contained pack file. */
  file?: string;
  /** A campaign: its packs' self-contained files, in the order of the campaign. */
  files?: string[];
  /** Name of the campaign. */
  title?: string;
  /** The game's character flap, the same in every pack. */
  characterFlap: Sheet;
  /** The game's creation sheet; absent from exports made when each pack had its own. */
  creationSheet?: Sheet;
  /** The game's player elements; absent from exports made before they could be declared. */
  player?: PlayerElement[];
  /** The game's universe (words, look); absent when it is an untouched Creuxval. */
  universe?: Universe;
}

/** JSON safe inside a <script> element. */
export function embedJson(value: Embedded): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** The pack files embedded: one for a pack, several for a campaign. */
export const embeddedFiles = (e: Embedded): string[] => e.files ?? (e.file ? [e.file] : []);

export function readEmbedded(text: string): Embedded | undefined {
  if (!text.trim()) return undefined;
  try {
    const value = JSON.parse(text) as Embedded;
    const files = embeddedFiles(value);
    return files.length && files.every((f) => typeof f === 'string') && value.characterFlap ? value : undefined;
  } catch {
    return undefined;
  }
}
