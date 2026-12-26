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
import { filePlayer, linkStats, refreshPlayer, savedPlayer } from './player';
import { newId } from './ids';
import { gameOf, getGame } from './game';
import { allSheets, createBlock, createFolder, createQuestFlap } from './pack';
import { completeUniverse, defaultNightRows, savedUniverse } from './universe';
import { PACK_TYPES, type Block, type Effect, type Pack, type RichText } from './types';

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
 * 6: echoes and replacements (lot 11): the hub states become echoes, the
 * « ordre libre » an ordinary rule; replacement sheets.
 * 7: player elements (lot 12a): the tests, conditions and fights point to an
 * element of the character sheet by its id; `data.player` keeps those the
 * pack uses, so that it can name them when its game is not open.
 */
export const FILE_VERSION = 7;
export const PACK_FILE_NAME = 'pack.json';
export const IMAGES_DIR = 'images';

/** A pack as saved: without the character flap, common to every pack. */
export type SavedPack = Omit<Pack, 'characterFlap' | 'creationSheet'>;

export interface PackFile {
  kind: typeof FILE_KIND;
  version: number;
  pack: Pack;
  /** Self-contained variant only: image path → data URL. */
  assets?: Record<string, string>;
}

/** A parsed pack file; `migratedFrom`: the older schema version it was migrated from (reported once to the author). */
export type ParsedPack = PackFile & { migratedFrom?: number } & Migration;

/** What a migration changed that the author should look at. */
export interface Migration {
  /** Sentences for the author. */
  notes?: string[];
  /** Start outcomes of former hub states, left out because nothing in the pack cites them (see keepCitedOutcomes). */
  dropped?: DroppedOutcome[];
}

export interface DroppedOutcome {
  echo: string;
  outcome: string;
  /** Its place among the outcomes. */
  index: number;
}

export function toFile(pack: Pack, assets?: Record<string, string>): Omit<PackFile, 'pack'> & { pack: SavedPack } {
  const { characterFlap: _flap, creationSheet: _creation, ...content } = pack;
  const { player: _player, universe: _universe, ...own } = pack.data;
  const player = savedPlayer(pack);
  const universe = savedUniverse(pack.data.universe);
  const saved = { ...content, data: { ...own, ...(universe ? { universe } : {}), ...(player.length ? { player } : {}) } as Pack['data'] };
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
  const game = gameOf(pack.data.universe);
  pack.data.universe = structuredClone(game?.universe) ?? completeUniverse(pack.data.universe);
  pack.data.player = filePlayer(pack.data.player);
  linkStats(pack);
  migrateV4(pack);
  pack.nightRows ??= defaultNightRows();
  pack.folder ??= createFolder();
  pack.questFlap ??= createQuestFlap();
  const { characterFlap, creationSheet, player } = game ?? getGame();
  pack.characterFlap = structuredClone(characterFlap);
  pack.creationSheet = structuredClone(creationSheet);
  const migration = migrateV5(pack);
  pack.data.player = refreshPlayer(player, pack);
  declareDayTracks(pack);
  allSheets(pack).forEach((sheet, s) => {
    if (!Array.isArray(sheet.faces)) throw new PackFileError(`Feuille ${s + 1} sans faces.`);
    sheet.faces.forEach((face, f) => face.blocks.forEach((b, i) => checkBlock(b, `feuille ${s + 1}, face ${f + 1}, bloc ${i + 1}`)));
  });
  const from = data.version ?? 1;
  data.version = FILE_VERSION;
  // Renvois written as text (« §12 », « jour 3 ») become real renvois.
  return { ...data, pack: linkPack(pack), ...(from < FILE_VERSION ? { migratedFrom: from } : {}), ...migration };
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
 * dependency, no shared resource. Its id is kept: the
 * packs of a campaign refer to it by that id.
 */
function migrateV3(pack: Pack): void {
  pack.id ||= newId();
  pack.shortTitle ??= '';
  pack.links ??= { hub: null };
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

/** Every object of a value, itself included. */
function walkObjects(value: unknown, visit: (o: Record<string, unknown>) => void): void {
  if (!value || typeof value !== 'object') return;
  if (!Array.isArray(value)) visit(value as Record<string, unknown>);
  Object.values(value).forEach((v) => walkObjects(v, visit));
}

/** Whether a pack cites an outcome of an echo: in an effect, or written in a text (« Crypte des Varlet : menaçante »). */
function citesOutcome(pack: Pack, owner: string, echo: { id: string; subject: string }, outcome: string): boolean {
  let found = false;
  walkObjects(pack, (o) => {
    const t = o.target as Effect['target'] | undefined;
    if (t && typeof t === 'object' && t.kind === 'echo' && t.id === echo.id && (t.pack ?? pack.id) === owner && t.outcome === outcome) found = true;
    if (Object.values(o).some((v) => typeof v === 'string' && v.includes(`${echo.subject} : ${outcome}`))) found = true;
  });
  return found;
}

/** Fields of format 5 that format 6 no longer has. */
type PackV5 = Omit<Pack, 'data'> & { freeOrder?: string; data: Pack['data'] & { hubStates?: { id: string; subject: string; outcomes: string[]; start?: string }[] } };

/**
 * Format 5 → 6 (lot 11). A hub state becomes an echo with the same id: its
 * lines, effects and references follow. Nothing ticked is now the situation
 * at the start, so its start outcome is left out, unless the pack cites it.
 * The « ordre libre » becomes the last rule of the defeat face, where it was
 * printed, and a note of the enemies that recalled it.
 */
function migrateV5(saved: Pack): Migration {
  const pack = saved as unknown as PackV5;
  const notes: string[] = [];
  const dropped: DroppedOutcome[] = [];
  const freeOrder = pack.freeOrder?.trim() ?? '';
  delete pack.freeOrder;

  const visit = (b: Block) => {
    const p = b.params as Record<string, unknown>;
    if (b.type === 'echoLine') {
      if (p.state) p.echo = p.state;
      delete p.state;
    }
    if (b.type === 'enemy') {
      if (p.freeOrder && freeOrder) p.groupNote = [String(p.groupNote ?? '').trim(), `Ordre libre : ${freeOrder}`].filter(Boolean).join(' ');
      delete p.freeOrder;
    }
    for (const e of b.effects ?? []) if ((e.target.kind as string) === 'state') e.target.kind = 'echo';
    b.children?.forEach(visit);
  };
  for (const sheet of [...pack.sheets, pack.folder, pack.questFlap]) sheet?.faces?.forEach((f) => f.blocks?.forEach(visit));

  const states = pack.data.hubStates ?? [];
  delete pack.data.hubStates;
  const kept: string[] = [];
  for (const { id, subject, outcomes, start } of states) {
    const echo = { id, subject, outcomes: [...outcomes] };
    const index = start ? outcomes.indexOf(start) : -1;
    if (start && index >= 0) {
      if (outcomes.length === 1 || citesOutcome(saved, pack.id, echo, start)) kept.push(`« ${subject} : ${start} »`);
      else {
        echo.outcomes.splice(index, 1);
        dropped.push({ echo: id, outcome: start, index });
      }
    }
    pack.data.echoes.push(echo);
  }
  if (states.length) notes.push('Les états du hub sont devenus des échos : rien de coché = situation de départ.');
  if (kept.length) notes.push(keptNote(kept));

  if (freeOrder && pack.folder) {
    const face = pack.folder.faces[1];
    const rule = { term: [{ type: 'text' as const, text: 'Ordre libre' }], text: [{ type: 'text' as const, text: freeOrder }] };
    const box = [...face.blocks].reverse().find((b) => b.type === 'rulesBox');
    if (box?.type === 'rulesBox') box.params.rules.push(rule);
    else face.blocks.push(createBlock('rulesBox', { rules: [rule] }));
    notes.push("L'« ordre libre » est devenu une règle ordinaire de la face défaite : garde-la ou supprime-la.");
  }
  return { ...(notes.length ? { notes } : {}), ...(dropped.length ? { dropped } : {}) };
}

const keptNote = (outcomes: string[]) =>
  outcomes.length > 1 ? `Issues de départ gardées, car elles sont citées : ${outcomes.join(', ')}.` : `Issue de départ gardée, car elle est citée : ${outcomes[0]}.`;

/**
 * Packs of a campaign opened together: a start outcome left out of a hub by
 * the migration is put back when another pack cites it. Returns the note
 * for the author, if any.
 */
export function keepCitedOutcomes(packs: { pack: Pack; dropped?: DroppedOutcome[] }[]): string[] {
  const kept: string[] = [];
  for (const { pack, dropped } of packs)
    for (const d of dropped ?? []) {
      const echo = pack.data.echoes.find((e) => e.id === d.echo);
      if (!echo || echo.outcomes.includes(d.outcome) || !packs.some((o) => o.pack !== pack && citesOutcome(o.pack, pack.id, echo, d.outcome))) continue;
      echo.outcomes.splice(d.index, 0, d.outcome);
      kept.push(`« ${echo.subject} : ${d.outcome} »`);
    }
  return kept.length ? [keptNote(kept)] : [];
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
