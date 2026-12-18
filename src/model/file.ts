/**
 * Pack file format. On disk a pack is a folder:
 *   pack.json   the content (this format)
 *   images/…    the illustrations, referenced by path from pack.json
 * The self-contained variant (export on browsers without folder access)
 * embeds the images in pack.json as data URLs under `assets`.
 */
import { CATALOG } from './catalog';
import { emptyData } from './data';
import { newId } from './ids';
import { allSheets, createQuestFlap, defaultNightRows } from './pack';
import type { Block, Pack } from './types';

export const FILE_KIND = 'editeur-journal/pack';
/** 2: pack data, inline components linked to it, effects, quest flap (lot 2). */
export const FILE_VERSION = 2;
export const PACK_FILE_NAME = 'pack.json';
export const IMAGES_DIR = 'images';

export interface PackFile {
  kind: typeof FILE_KIND;
  version: number;
  pack: Pack;
  /** Self-contained variant only: image path → data URL. */
  assets?: Record<string, string>;
}

export function toFile(pack: Pack, assets?: Record<string, string>): PackFile {
  return assets ? { kind: FILE_KIND, version: FILE_VERSION, pack, assets } : { kind: FILE_KIND, version: FILE_VERSION, pack };
}

export function serialize(pack: Pack, assets?: Record<string, string>): string {
  return JSON.stringify(toFile(pack, assets), null, 2) + '\n';
}

export class PackFileError extends Error {}

function checkBlock(block: Block, where: string): void {
  if (!block || typeof block.id !== 'string' || !(block.type in CATALOG) || typeof block.params !== 'object') {
    throw new PackFileError(`Composant invalide (${where}).`);
  }
  block.children?.forEach((c, i) => checkBlock(c, `${where}, enfant ${i + 1}`));
}

/** Parses and checks a pack file. Throws PackFileError with a message for the author. */
export function parse(json: string): PackFile {
  let data: PackFile;
  try {
    data = JSON.parse(json);
  } catch {
    throw new PackFileError("Ce fichier n'est pas un JSON valide.");
  }
  if (data?.kind !== FILE_KIND || !data.pack) throw new PackFileError("Ce fichier n'est pas un pack.");
  if (data.version > FILE_VERSION) {
    throw new PackFileError(`Ce pack vient d'une version plus récente de l'éditeur (format ${data.version}).`);
  }
  const pack = data.pack;
  if (!Array.isArray(pack.sheets)) throw new PackFileError('Pack sans feuilles.');
  if ((data.version ?? 1) < 2) migrateV1(pack);
  pack.firstStepNumber ??= 0;
  pack.data = { ...emptyData(), ...pack.data };
  pack.nightRows ??= defaultNightRows();
  pack.questFlap ??= createQuestFlap();
  allSheets(pack).forEach((sheet, s) => {
    if (!Array.isArray(sheet.faces)) throw new PackFileError(`Feuille ${s + 1} sans faces.`);
    sheet.faces.forEach((face, f) => face.blocks.forEach((b, i) => checkBlock(b, `feuille ${s + 1}, face ${f + 1}, bloc ${i + 1}`)));
  });
  data.version = FILE_VERSION;
  return data;
}

/**
 * Format 1 (lot 1) → 2: environments typed in each day header become pack
 * data; night lists kept their rows typed in full, so they do not add the
 * common rows.
 */
function migrateV1(pack: Pack): void {
  pack.data = emptyData();
  const envs = pack.data.environments;
  const visit = (b: Block) => {
    const p = b.params as Record<string, unknown>;
    if (b.type === 'dayHeader') {
      const name = String(p.environmentName ?? '').trim();
      const icon = String(p.environmentIcon ?? '').trim();
      let env = name ? envs.find((e) => e.name === name) : undefined;
      if (name && !env) {
        env = { id: newId(), name, icon, rule: '' };
        envs.push(env);
      }
      delete p.environmentName;
      delete p.environmentIcon;
      p.environment = env?.id ?? '';
    }
    if (b.type === 'nightList') p.common ??= false;
    b.children?.forEach(visit);
  };
  pack.sheets.forEach((s) => s.faces?.forEach((f) => f.blocks?.forEach(visit)));
}

/** Image paths used by the pack. */
export function usedImages(pack: Pack): string[] {
  const paths = new Set<string>();
  const visit = (b: Block) => {
    if (b.type === 'illustration' && b.params.image) paths.add(b.params.image);
    b.children?.forEach(visit);
  };
  allSheets(pack).forEach((s) => s.faces.forEach((f) => f.blocks.forEach(visit)));
  return [...paths];
}
