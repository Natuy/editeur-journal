/**
 * Pack file format. On disk a pack is a folder:
 *   pack.json   the content (this format)
 *   images/…    the illustrations, referenced by path from pack.json
 * The self-contained variant (export on browsers without folder access)
 * embeds the images in pack.json as data URLs under `assets`.
 */
import { linkPack } from './refs';
import { DEFAULT_FORMAT, FORMATS } from '../config/formats';
import { CATALOG } from './catalog';
import { emptyData } from './data';
import { newId } from './ids';
import { characterFlapCopy } from './game';
import { allSheets, createFolder, createQuestFlap, defaultNightRows } from './pack';
import { PACK_TYPES, type Block, type Pack, type RichText } from './types';

export const FILE_KIND = 'editeur-journal/pack';
/**
 * Schema version of the pack format.
 * 2: pack data, inline components linked to it, effects, quest flap (lot 2).
 * 3: chemise, list items with sub-items (lot 3). The character flap is not
 * part of the pack: it belongs to the game file.
 * 4: campaign (lot 6): short title, dependencies between packs, « ordre
 * libre », references to other packs, shared resources.
 * 5: hubs and expeditions (lot 7): pack type, sheet roles reference,
 * location, event and return, locations, events, hub states, enemies and
 * linked expeditions, free defeat symbols.
 */
export const FILE_VERSION = 5;
export const PACK_FILE_NAME = 'pack.json';
export const IMAGES_DIR = 'images';

/** A pack as saved: without the character flap, common to every pack. */
export type SavedPack = Omit<Pack, 'characterFlap'>;

export interface PackFile {
  kind: typeof FILE_KIND;
  version: number;
  pack: Pack;
  /** Self-contained variant only: image path → data URL. */
  assets?: Record<string, string>;
}

/** A parsed pack file; `migratedFrom`: the older schema version it was migrated from (reported once to the author). */
export type ParsedPack = PackFile & { migratedFrom?: number };

export function toFile(pack: Pack, assets?: Record<string, string>): Omit<PackFile, 'pack'> & { pack: SavedPack } {
  const { characterFlap: _common, ...saved } = pack;
  return assets
    ? { kind: FILE_KIND, version: FILE_VERSION, pack: saved, assets }
    : { kind: FILE_KIND, version: FILE_VERSION, pack: saved };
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
export function parse(json: string): ParsedPack {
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
  if ((data.version ?? 1) < 3) migrateV2(pack);
  pack.firstStepNumber ??= 0;
  // Idempotent: they also complete a recent file written by hand.
  migrateV3(pack);
  if (!(typeof pack.format === 'string' && pack.format in FORMATS)) pack.format = DEFAULT_FORMAT;
  pack.data = { ...emptyData(), ...pack.data };
  migrateV4(pack);
  pack.nightRows ??= defaultNightRows();
  pack.folder ??= createFolder();
  pack.questFlap ??= createQuestFlap();
  pack.characterFlap = characterFlapCopy();
  declareDayTracks(pack);
  allSheets(pack).forEach((sheet, s) => {
    if (!Array.isArray(sheet.faces)) throw new PackFileError(`Feuille ${s + 1} sans faces.`);
    sheet.faces.forEach((face, f) => face.blocks.forEach((b, i) => checkBlock(b, `feuille ${s + 1}, face ${f + 1}, bloc ${i + 1}`)));
  });
  const from = data.version ?? 1;
  data.version = FILE_VERSION;
  // Renvois written as text (« §12 », « jour 3 ») become real renvois.
  return { ...data, pack: linkPack(pack), ...(from < FILE_VERSION ? { migratedFrom: from } : {}) };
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

/** Format 2 → 3: list items get sub-items. The chemise is created by parse(). */
function migrateV2(pack: Pack): void {
  const visit = (b: Block) => {
    if (b.type === 'list') {
      const items = b.params.items as unknown[];
      b.params.items = items.map((it) => (Array.isArray(it) ? { text: it as RichText, sub: [] } : (it as (typeof b.params.items)[number])));
    }
    b.children?.forEach(visit);
  };
  [...pack.sheets, pack.questFlap].forEach((s) => s?.faces?.forEach((f) => f.blocks?.forEach(visit)));
}

/**
 * Format 3 → 4 (lot 6): a pack made before campaigns stands alone. Nothing
 * of what it shows changes: no short title (the title is used), no
 * dependency, no « ordre libre », no shared resource. Its id is kept: the
 * packs of a campaign refer to it by that id.
 */
function migrateV3(pack: Pack): void {
  pack.id ||= newId();
  pack.shortTitle ??= '';
  pack.links ??= { hub: null };
  pack.freeOrder ??= '';
}

/**
 * Format 4 → 5 (lot 7): a pack without a type is linear, as the cahier des
 * charges asks, even if it declared dependencies; its sheets keep their role
 * and the author picks the type in the pack sheet. The expeditions a hub declared in its dependencies become
 * pack data (« Expédition liée »), with an empty reward.
 */
function migrateV4(pack: Pack): void {
  const links = pack.links as Pack['links'] & { expeditions?: { pack: string; title: string; day: number }[] };
  if (!PACK_TYPES.includes(pack.type)) pack.type = 'linear';
  pack.setting ??= '';
  if (links.expeditions) {
    for (const e of links.expeditions)
      if (!pack.data.expeditions.some((x) => x.pack === e.pack)) pack.data.expeditions.push({ id: newId(), pack: e.pack, title: e.title, day: e.day, reward: '' });
    delete links.expeditions;
  }
  if (pack.type === 'hub' && pack.folder) pack.folder.template = 'hubFolder';
}

/**
 * A free Piste de cases « une case par jour » (briefly offered on the block)
 * becomes the declared track « Jours », which the blocks then point to.
 */
function declareDayTracks(pack: Pack): void {
  const visit = (b: Block) => {
    const p = b.params as Record<string, unknown>;
    if (b.type === 'track' && p.perDay) {
      let days = pack.data.tracks.find((t) => t.perDay);
      if (!days) {
        days = { id: newId(), name: 'Jours', boxes: 7, countdown: false, perDay: true };
        pack.data.tracks.push(days);
      }
      p.track = days.id;
    }
    if (b.type === 'track') delete p.perDay;
    // Packs saved before the fight could be declared.
    if (b.type === 'enemy') p.combat ??= null;
    b.children?.forEach(visit);
  };
  allSheets(pack).forEach((s) => s.faces.forEach((f) => f.blocks.forEach(visit)));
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
