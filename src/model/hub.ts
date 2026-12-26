/**
 * What the hub components compute (lot 8): the printed name of a sheet and
 * of its faces, the targets of the Renvois vers une face, the access
 * conditions of the locations, the sheets an expedition replaces in its hub,
 * and the effects a Boutique generates.
 */
import { TEMPLATES, type Template } from '../config/formats';
import type { CampaignIndex, CampaignPack } from './campaign';
import { declaredEffects } from './effects';
import { dayWord, wordsOf } from './universe';
import { allSheets, formatDays, readingSheets, sheetEvent, sheetLocation } from './pack';
import type { Block, Effect, Location, Pack, PackData, Sheet } from './types';

/** A view of a sheet as it is read: one face, or the two faces of an open double page. */
export interface SheetView {
  faces: number[];
  /** « recto », « face 1 », « faces 2–3 », « couverture ». */
  name: string;
}

export function sheetViews(sheet: Pick<Sheet, 'template'>): SheetView[] {
  let i = 0;
  return TEMPLATES[sheet.template].layout.map((entry) => {
    if (Array.isArray(entry)) {
      const faces = entry.map(() => i++);
      return { faces, name: `faces ${entry.map((e) => e.replace(/^\D+/, '')).join('–')}` };
    }
    return { faces: [i++], name: entry.toLowerCase() };
  });
}

/** Name of a face in print: « recto », « faces 2–3 », « face 3 » on the chemise. */
export function printFaceName(sheet: Sheet, faceIndex: number): string {
  if ((TEMPLATES[sheet.template] as Template).size === 'folder') return `face ${faceIndex + 1}`;
  return sheetViews(sheet).find((v) => v.faces.includes(faceIndex))?.name ?? '';
}

/**
 * Name of a sheet in print, as the player finds it in the chemise:
 * « Feuille 0 » (reference), « Feuille 7 » (location), « Feuille E2 »
 * (event), « Chemise », « Jours 2–4 ».
 */
export function printSheetName(pack: Pack, sheet: Sheet): string {
  if (sheet === pack.folder || sheet.role === 'folder') return 'Chemise';
  switch (sheet.role) {
    case 'questFlap':
      return 'Rabat quêtes';
    case 'characterFlap':
      return 'Rabat personnage';
    case 'creation':
      return 'Création';
    case 'reference': {
      const references = pack.sheets.filter((s) => s.role === 'reference');
      return references.length === 1 ? 'Feuille 0' : sheet.name?.trim() || 'Référence';
    }
    case 'location': {
      const l = sheetLocation(pack, sheet);
      return l ? `Feuille ${l.number}` : 'Feuille de lieu';
    }
    case 'replacement': {
      const l = sheetLocation(pack, sheet);
      return l ? `Nouvelle feuille ${l.number}` : 'Feuille de remplacement';
    }
    case 'event': {
      const e = sheetEvent(pack, sheet);
      return e?.code.trim() ? `Feuille ${e.code.trim()}` : `Feuille ${e?.name ?? "d'événement"}`;
    }
    case 'return':
      return sheet.name?.trim() || 'Feuille de retour';
    default:
      return formatDays(sheet.days, wordsOf(pack.data));
  }
}

/** `packId`: the face is in another pack (the map of the hub, from a replacement sheet). */
export const faceTarget = (sheetId: string, faceIndex: number, packId?: string) => `face:${sheetId}:${faceIndex}${packId ? `:${packId}` : ''}`;
export const packTarget = (packId: string) => `pack:${packId}`;

export function parseTarget(target: string): { kind: 'face'; sheet: string; face: number; pack?: string } | { kind: 'pack'; pack: string } | undefined {
  const [kind, a, b, c] = target.split(':');
  if (kind === 'face' && a && b !== undefined && /^\d+$/.test(b)) return { kind, sheet: a, face: Number(b), ...(c ? { pack: c } : {}) };
  if (kind === 'pack' && a) return { kind, pack: a };
  return undefined;
}

/** The hub an expedition starts from, if it is open. */
const hubOf = (pack: Pack, campaign?: CampaignIndex): CampaignPack | undefined => (pack.links.hub ? campaign?.packs.get(pack.links.hub.pack) : undefined);

/** Faces of the hub, as an expedition points to them: « Feuille 0, faces 2–3 (Salicorne) ». */
function hubFaces(pack: Pack, campaign?: CampaignIndex): [string, string][] {
  const hub = hubOf(pack, campaign);
  if (!hub) return [];
  return [...hub.faceNames].filter(([t]) => t.startsWith('face:')).map(([t, name]) => [`${t}:${hub.id}`, `${name} (${hub.shortTitle})`]);
}

/** What the hub components read about the pack's sheets. */
export interface FaceDirectory {
  /** Target (« face:… », « pack:… ») → its printed name: « Feuille 0, faces 2–3 », « Les otages du Gué-Noir ». */
  names: Map<string, string>;
  /** Location id → id of its sheet. */
  locationSheets: Map<string, string>;
  /** Event id → id of its sheet. */
  eventSheets: Map<string, string>;
  /** Declared enemy → where its full card is first printed (« jour 2 »), for its short reminders. */
  enemyCards: Map<string, string>;
}

export function emptyDirectory(): FaceDirectory {
  return { names: new Map(), locationSheets: new Map(), eventSheets: new Map(), enemyCards: new Map() };
}

export function faceDirectory(pack: Pack, campaign?: CampaignIndex): FaceDirectory {
  const dir = emptyDirectory();
  for (const sheet of allSheets(pack)) {
    const name = printSheetName(pack, sheet);
    sheet.faces.forEach((_, i) => dir.names.set(faceTarget(sheet.id, i), `${name}, ${printFaceName(sheet, i)}`));
    if (sheet.role === 'location' && sheet.item && !dir.locationSheets.has(sheet.item)) dir.locationSheets.set(sheet.item, sheet.id);
    if (sheet.role === 'event' && sheet.item && !dir.eventSheets.has(sheet.item)) dir.eventSheets.set(sheet.item, sheet.id);
  }
  // The first full card of each declared enemy, in reading order: « jour 2 » under the day header that precedes it.
  for (const sheet of readingSheets(pack)) {
    let day: number | undefined = sheet.role === 'day' ? sheet.days[0] : undefined;
    sheet.faces.forEach((face, faceIndex) => {
      const visit = (b: Block) => {
        if (b.type === 'dayHeader' && sheet.role !== 'return') day = b.params.day;
        if (b.type === 'enemy' && b.params.enemy && !b.params.compact && !dir.enemyCards.has(b.params.enemy))
          dir.enemyCards.set(b.params.enemy, day !== undefined ? `${dayWord(wordsOf(pack.data))} ${day}` : (dir.names.get(faceTarget(sheet.id, faceIndex)) ?? printSheetName(pack, sheet)));
        b.children?.forEach(visit);
      };
      face.blocks.forEach(visit);
    });
  }
  for (const e of pack.data.expeditions) if (e.pack) dir.names.set(packTarget(e.pack), campaign?.packs.get(e.pack)?.title ?? e.title);
  for (const other of campaign?.packs.values() ?? []) if (other.id !== pack.id) dir.names.set(packTarget(other.id), other.title);
  for (const [target, name] of hubFaces(pack, campaign)) dir.names.set(target, name);
  return dir;
}

/** Targets offered to a Renvoi vers une face: the views of each sheet, then the other packs. */
export function faceTargets(pack: Pack, campaign?: CampaignIndex): { value: string; label: string; group: string }[] {
  const dir = faceDirectory(pack, campaign);
  const out: { value: string; label: string; group: string }[] = [];
  for (const sheet of allSheets(pack)) {
    const name = printSheetName(pack, sheet);
    for (const view of sheetViews(sheet)) {
      const value = faceTarget(sheet.id, view.faces[0]);
      out.push({ value, label: dir.names.get(value) ?? name, group: 'Faces' });
    }
  }
  // The faces of a view have the same name: the first one is offered.
  const seen = new Set<string>();
  for (const [value, label] of hubFaces(pack, campaign)) {
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ value, label, group: `Faces de ${hubOf(pack, campaign)!.shortTitle}` });
  }
  for (const [value, label] of dir.names) if (value.startsWith('pack:')) out.push({ value, label, group: 'Packs' });
  return out;
}

/**
 * Access condition of a location as the Index des lieux prints it:
 * « dès le jour 4 », also for a location opened by an event (its day).
 */
export function lockDayLabel(data: PackData, location: Location): string {
  if (location.lockKind === 'day') return `dès le ${dayWord(wordsOf(data))} ${location.lockDay}`;
  if (location.lockKind === 'event') {
    const event = data.events.find((e) => e.id === location.lockEvent);
    return event ? `dès le ${dayWord(wordsOf(data))} ${event.day}` : '';
  }
  return '';
}

/** Text of the Mention de verrou taken from the location: « Verrouillée tant que la feuille E2 n'est pas lue. » */
export function lockNoticeText(data: PackData, location: Location | undefined): string {
  if (!location) return '';
  if (location.lockKind === 'day') return `Verrouillée jusqu'au ${dayWord(wordsOf(data))} ${location.lockDay}.`;
  if (location.lockKind === 'event') {
    const event = data.events.find((e) => e.id === location.lockEvent);
    const name = event?.code.trim() ? `la feuille ${event.code.trim()}` : `la feuille « ${event?.name ?? '?'} »`;
    return `Verrouillée tant que ${name} n'est pas lue.`;
  }
  return '';
}

/** Key of an echo in a game played on screen: its value is the ticked outcome. */
export const echoKey = (id: string): string => `echo:${id}`;

/** One line of the consigne printed on the return sheet: « Si La crypte : ouverte, remplace la feuille du Lieu 4 (Le Prieuré des Lanternes) ». */
export interface ReplacementLine {
  /** « La crypte : ouverte »; empty: at every return. */
  condition: string;
  number: number;
  name: string;
}

/** What the return sheet tells to replace in the hub, in the order of the locations. */
export function replacementLines(pack: Pack, campaign?: CampaignIndex): ReplacementLine[] {
  return pack.sheets
    .flatMap((sheet) => {
      const l = sheet.role === 'replacement' ? sheetLocation(pack, sheet) : undefined;
      if (!l) return [];
      const c = sheet.condition;
      const data = c?.pack ? campaign?.packs.get(c.pack)?.data : pack.data;
      const subject = c && (data?.echoes.find((e) => e.id === c.id)?.subject ?? c.subject);
      return [{ condition: c ? `${subject} : ${c.outcome}` : '', number: l.number, name: l.name }];
    })
    .sort((a, b) => a.number - b.number);
}

/** The effects a Boutique generates: each item linked to a resource gives it (possible: the player may buy it). */
export function shopEffects(block: Block): Effect[] {
  if (block.type !== 'shop') return [];
  return block.params.items
    .filter((item) => item.resource)
    .map((item) => ({ verb: 'gives' as const, target: { kind: 'resource' as const, id: item.resource! }, quantity: '1', certainty: 'possible' as const }));
}

/** Effects of a block: declared (options of a Choix included), plus those a Boutique generates. */
export function ownEffects(block: Block): Effect[] {
  return [...declaredEffects(block), ...shopEffects(block)];
}
