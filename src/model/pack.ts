/**
 * Pure operations on a pack. Each returns a new pack and leaves its input
 * untouched, which keeps the undo history simple (a list of snapshots).
 */
import { DEFAULT_FORMAT, FORMATS, TEMPLATES, type FormatId, type PageFormat } from '../config/formats';
import { CATALOG } from './catalog';
import { emptyData } from './data';
import { characterFlapCopy, creationSheetCopy, playerCopy } from './game';
import { newId } from './ids';
import { showRefs } from './richtext';
import type { Block, BlockParams, BlockType, Effect, Face, FightLink, HubEvent, Location, NightRow, Pack, PackData, PackType, Sheet, SheetRole, TemplateId } from './types';

export { newId };

function clone<T>(value: T): T {
  return structuredClone(value);
}

/** Applies a mutation to a copy of the pack. */
export function produce(pack: Pack, mutate: (draft: Pack) => void): Pack {
  const draft = clone(pack);
  mutate(draft);
  return draft;
}

// ---- Creation ----

export function faceLabels(template: TemplateId): string[] {
  return TEMPLATES[template].layout.flat();
}

export function createSheet(template: TemplateId, role: SheetRole = 'day', days: number[] = []): Sheet {
  return {
    id: newId(),
    template,
    role,
    days,
    faces: faceLabels(template).map(() => ({ id: newId(), blocks: [] })),
  };
}

export function createBlock<T extends BlockType>(type: T, params?: Partial<BlockParams[T]>): Block {
  const def = CATALOG[type];
  const block = { id: newId(), type, params: { ...def.defaults(), ...params } } as unknown as Block;
  if (def.accepts) block.children = [];
  return block;
}

/** Night rows of the prototype, common to every night. */
export function defaultNightRows(): NightRow[] {
  return [
    { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
    { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
    { action: 'Torche', status: 'optional', effect: '−3 fatigue', quest: false },
  ];
}

export function createQuestFlap(): Sheet {
  return createSheet('questFlap', 'questFlap');
}

/** Chemise with its usual components on each face; a hub's has the departure as face 3. */
export function createFolder(type: PackType = 'linear'): Sheet {
  const folder = createSheet(type === 'hub' ? 'hubFolder' : 'folder', 'folder');
  const [cover, defeat, third, back] = folder.faces;
  cover.blocks = [
    createBlock('faceNote', { text: 'Face 1 · couverture' }),
    createBlock('packNumber'),
    createBlock('pageTitle', { text: 'Titre du pack' }),
    createBlock('synopsis'),
    createBlock('techSheet'),
  ];
  defeat.blocks = [
    createBlock('faceNote', { text: 'Face 2 · revers de la couverture' }),
    createBlock('pageTitle', { text: 'Si tu tombes' }),
  ];
  third.blocks =
    type === 'hub'
      ? [createBlock('faceNote', { text: "Face 3 · s'ouvre au dernier jour, après l'événement du départ" }), createBlock('pageTitle', { text: 'Le départ' })]
      : [
          createBlock('faceNote', { text: type === 'expedition' ? "Face 3 · visible une fois l'expédition finie" : 'Face 3 · visible une fois toutes les feuilles jouées' }),
          createBlock('pageTitle', { text: 'Bilan' }),
        ];
  back.blocks = [
    createBlock('faceNote', { text: type === 'linear' ? 'Face 4 · dos, visible chemise fermée' : 'Face 4 · dos' }),
    createBlock('pageTitle', { text: 'Titre du pack' }),
    createBlock('sectionTitle', { text: 'Échos' }),
    ...(type === 'hub' ? [createBlock('sectionTitle', { text: 'État de la ville' }), createBlock('faceNote', { text: 'Coché au fil des retours.' })] : []),
    createBlock('sectionTitle', { text: 'Journal' }),
    createBlock('freeText', { placeholder: "Ce qui s'est passé, en quelques lignes…", lines: 3 }),
  ];
  return folder;
}

// ---- Pack types and sheet roles ----

export const PACK_TYPE_LABELS: Record<PackType, string> = { linear: 'Linéaire', hub: 'Hub', expedition: 'Expédition' };

/** Label of a pack in the campaign list, with its type: « Pack 1 · linéaire », « Pack 2 · hub », « Expédition 3 ». */
export function campaignPackLabel(pack: Pick<Pack, 'type' | 'number'>): string {
  if (pack.type === 'expedition') return `Expédition ${pack.number}`;
  return `Pack ${pack.number} · ${PACK_TYPE_LABELS[pack.type].toLowerCase()}`;
}

/** Usual roles of a type of pack, offered first (cahier hub et expéditions, « Types de pack et gabarits »). */
export const SHEET_ROLES: Record<PackType, SheetRole[]> = {
  linear: ['day'],
  hub: ['location', 'event', 'reference'],
  expedition: ['day', 'return', 'replacement'],
};

/**
 * Roles a pack may give its sheets: the usual ones of its type, then those of
 * the other types (a location in a linear pack, a day sheet in a hub). A
 * return or a replacement needs a hub to come back to.
 */
export function sheetRoles(pack: Pick<Pack, 'type' | 'links'>): SheetRole[] {
  const usual = SHEET_ROLES[pack.type];
  const others = (['day', 'location', 'event', 'reference', 'return', 'replacement'] as SheetRole[]).filter(
    (role) => !usual.includes(role) && (pack.links.hub || (role !== 'return' && role !== 'replacement')),
  );
  return [...usual, ...others];
}

/** Last day of a pack, over its day sheets and its dated events; 0 without any. */
export function lastDay(pack: Pick<Pack, 'sheets' | 'data'>): number {
  return Math.max(0, ...pack.sheets.filter((s) => s.role === 'day').flatMap((s) => s.days), ...pack.data.events.map((e) => e.day));
}

export const ROLE_LABELS: Partial<Record<SheetRole, string>> = {
  day: 'Feuille de jours',
  creation: 'Feuille de création',
  reference: 'Feuille de référence',
  location: 'Feuille de lieu',
  event: "Feuille d'événement",
  return: 'Feuille de retour',
  replacement: 'Feuille de remplacement',
};

/** Templates a role may use: a reference sheet has 2 or 4 faces, a location or an event 2, a return 4. */
export const ROLE_TEMPLATES: Partial<Record<SheetRole, TemplateId[]>> = {
  day: ['single', 'double'],
  creation: ['single', 'double'],
  reference: ['single', 'double'],
  location: ['single'],
  event: ['single'],
  return: ['double'],
  replacement: ['single'],
};

/** Next free number among items (« Lieu 8 »). */
const next = (values: number[], first = 1) => (values.length ? Math.max(...values) + 1 : first);

/** Both faces of a location start with their En-tête de lieu (première visite, visites courantes). */
const startLocationFaces = (sheet: Sheet, title: string) =>
  sheet.faces.forEach((face) => face.blocks.push(createBlock('locationHeader'), createBlock('pageTitle', { text: title })));

/** A new location: declared in the pack data, with its sheet. */
export function addLocation(pack: Pack): { pack: Pack; sheet: Sheet } {
  const location: Location = {
    id: newId(),
    number: next(pack.data.locations.map((l) => l.number)),
    name: 'Nouveau lieu',
    defeatSymbol: pack.data.defeats[0]?.symbol ?? '●',
    lockKind: '',
    lockDay: 1,
    lockEvent: '',
  };
  const sheet = { ...createSheet('single', 'location'), item: location.id };
  startLocationFaces(sheet, location.name);
  return { pack: { ...pack, data: { ...pack.data, locations: [...pack.data.locations, location] }, sheets: [...pack.sheets, sheet] }, sheet };
}

/** A new dated event: declared in the pack data, with its sheet, the day after the last one of the pack. */
export function addEvent(pack: Pack): { pack: Pack; sheet: Sheet } {
  const day = lastDay(pack) + 1;
  const event: HubEvent = { id: newId(), day, code: day === 1 ? 'A' : `E${pack.data.events.filter((e) => e.day > 1).length + 1}`, name: day === 1 ? "L'arrivée" : 'Nouvel événement', summary: '' };
  const sheet = { ...createSheet('single', 'event', [day]), item: event.id };
  return { pack: { ...pack, data: { ...pack.data, events: [...pack.data.events, event] }, sheets: [...pack.sheets, sheet] }, sheet };
}

/** A sheet of the pack's own roles (day, creation, reference, return): `name` for a reference or a return sheet. */
export function createRoleSheet(pack: Pack, role: SheetRole, template: TemplateId): Sheet {
  if (role === 'day') {
    return createSheet(template, 'day', [lastDay(pack) + 1]);
  }
  const sheet = createSheet(template, role);
  if (role === 'reference') sheet.name = 'Référence';
  if (role === 'return') sheet.name = pack.links.hub ? `Retour à ${pack.links.hub.title}` : 'Retour';
  if (role === 'replacement') startLocationFaces(sheet, 'Nouveau visage du lieu');
  return sheet;
}

/** Changes the type of a pack; the chemise takes the template of the type (face 3: départ for a hub, bilan otherwise). */
export function setPackType(pack: Pack, type: PackType): Pack {
  return { ...pack, type, folder: { ...pack.folder, template: type === 'hub' ? 'hubFolder' : 'folder' } };
}

/** The hub's location as a replacement sheet keeps it: its lock is left out, the player has been there. */
export function replacedLocation(location: Location): Location {
  return { ...location, lockKind: '', lockDay: 1, lockEvent: '' };
}

/** The location or event a sheet is for; a replacement sheet has the hub's location. */
export function sheetLocation(pack: Pick<Pack, 'data'>, sheet: Sheet): Location | undefined {
  if (sheet.role === 'replacement') return sheet.item ? sheet.location : undefined;
  return sheet.role === 'location' ? pack.data.locations.find((l) => l.id === sheet.item) : undefined;
}
export function sheetEvent(pack: Pick<Pack, 'data'>, sheet: Sheet): HubEvent | undefined {
  return sheet.role === 'event' ? pack.data.events.find((e) => e.id === sheet.item) : undefined;
}

/**
 * Name of a sheet for the author: « Jours 2–4 », « Création », « Lieu 1 ·
 * Le port aux sauniers », « E1 · Le convoi vide », « Chemise »…
 */
export function sheetLabel(pack: Pack, sheet: Sheet): string {
  if (sheet === pack.folder || sheet.role === 'folder') return 'Chemise';
  switch (sheet.role) {
    case 'questFlap':
      return 'Rabat quêtes';
    case 'characterFlap':
      return 'Rabat personnage';
    case 'creation':
      return 'Création';
    case 'reference':
      return sheet.name?.trim() || 'Référence';
    case 'return':
      return sheet.name?.trim() || 'Retour';
    case 'replacement': {
      const l = sheetLocation(pack, sheet);
      return l ? `Remplace le Lieu ${l.number} · ${l.name}` : 'Remplacement sans lieu';
    }
    case 'location': {
      const l = sheetLocation(pack, sheet);
      return l ? `Lieu ${l.number} · ${l.name}` : 'Lieu non déclaré';
    }
    case 'event': {
      const e = sheetEvent(pack, sheet);
      return e ? `${e.code.trim() ? `${e.code.trim()} · ` : ''}${e.name}` : 'Événement non déclaré';
    }
    default:
      return formatDays(sheet.days);
  }
}

/**
 * The sheets of a hub grouped by role, as the tree shows them: reference,
 * then the locations by number, the events by day, the day sheets by day if
 * there are any; the other sheets last, in their order.
 */
export function hubGroups(pack: Pack): { role: SheetRole; label: string; sheets: Sheet[] }[] {
  const byNumber = (s: Sheet) => sheetLocation(pack, s)?.number ?? Number.POSITIVE_INFINITY;
  const byDay = (s: Sheet) => sheetEvent(pack, s)?.day ?? Number.POSITIVE_INFINITY;
  const of = (role: SheetRole) => pack.sheets.filter((s) => s.role === role);
  const groups: { role: SheetRole; label: string; sheets: Sheet[] }[] = [
    { role: 'reference', label: 'Référence', sheets: of('reference') },
    { role: 'location', label: 'Lieux', sheets: [...of('location')].sort((a, b) => byNumber(a) - byNumber(b)) },
    { role: 'event', label: 'Événements', sheets: [...of('event')].sort((a, b) => byDay(a) - byDay(b)) },
  ];
  const days = [...of('day')].sort((a, b) => (a.days[0] ?? Number.POSITIVE_INFINITY) - (b.days[0] ?? Number.POSITIVE_INFINITY));
  if (days.length) groups.push({ role: 'day', label: 'Jours', sheets: days });
  const others = pack.sheets.filter((s) => !['reference', 'location', 'event', 'day'].includes(s.role));
  if (others.length) groups.push({ role: 'return', label: 'Autres feuilles', sheets: others });
  return groups;
}

/** A new pack of a type: a hub starts with its reference sheet and the arrival (the event of day 1). */
export function createPack(type: PackType = 'linear'): Pack {
  let pack: Pack = {
    id: newId(),
    format: DEFAULT_FORMAT,
    type,
    setting: type === 'hub' ? 'ville semi-ouverte' : '',
    number: 1,
    title: 'Nouveau pack',
    shortTitle: '',
    synopsis: '',
    newRule: '',
    links: { hub: null },
    firstStepNumber: 1,
    nightRows: defaultNightRows(),
    data: { ...emptyData(), player: playerCopy() },
    sheets: type === 'hub' ? [{ ...createSheet('double', 'reference'), name: 'La carte' }] : [createSheet('double', 'day', [1])],
    folder: createFolder(type),
    questFlap: createQuestFlap(),
    characterFlap: characterFlapCopy(),
    creationSheet: creationSheetCopy(),
  };
  if (type === 'hub') pack = addEvent(pack).pack;
  return pack;
}

/** Page format of a pack; an unknown id falls back to the default format. */
export function packFormat(pack: Pick<Pack, 'format'>): PageFormat {
  return FORMATS[pack.format as FormatId] ?? FORMATS[DEFAULT_FORMAT];
}

/** Every sheet with faces to edit: the chemise, the pack's sheets, then the flaps. */
export function allSheets(pack: Pack): Sheet[] {
  return [pack.folder, ...pack.sheets, pack.questFlap, pack.characterFlap, pack.creationSheet];
}

/**
 * Sheets in the order steps are read: the sheets, then the chemise (its
 * review face is read once every sheet is played). A hub is not read in
 * order: its steps are numbered over its groups (reference, locations by
 * number, events by day), as the tree shows them.
 */
export function readingSheets(pack: Pack): Sheet[] {
  if (pack.type === 'hub') return [...hubGroups(pack).flatMap((g) => g.sheets), pack.folder];
  return [...pack.sheets, pack.folder];
}

// ---- Lookup ----

export interface BlockLocation {
  sheet: Sheet;
  sheetIndex: number;
  face: Face;
  faceIndex: number;
  /** Container block, when the block is a child. */
  parent?: Block;
  /** The array holding the block (face.blocks or parent.children). */
  list: Block[];
  index: number;
  block: Block;
}

function searchList(
  list: Block[],
  id: string,
  parent: Block | undefined,
): { parent?: Block; list: Block[]; index: number; block: Block } | undefined {
  for (const [index, block] of list.entries()) {
    if (block.id === id) return { parent, list, index, block };
    if (block.children) {
      const found = searchList(block.children, id, block);
      if (found) return found;
    }
  }
  return undefined;
}

/** Finds a block anywhere: on a face or inside containers, at any depth. */
export function findBlock(pack: Pack, id: string): BlockLocation | undefined {
  for (const [sheetIndex, sheet] of allSheets(pack).entries()) {
    for (const [faceIndex, face] of sheet.faces.entries()) {
      const found = searchList(face.blocks, id, undefined);
      if (found) return { sheet, sheetIndex, face, faceIndex, ...found };
    }
  }
  return undefined;
}

/** Top-level block of a face that holds the block (itself when on the face). */
export function topBlock(pack: Pack, id: string): Block | undefined {
  let loc = findBlock(pack, id);
  while (loc?.parent) loc = findBlock(pack, loc.parent.id);
  return loc?.block;
}

export function findFace(pack: Pack, faceId: string): { sheet: Sheet; face: Face; faceIndex: number } | undefined {
  for (const sheet of allSheets(pack)) {
    const faceIndex = sheet.faces.findIndex((f) => f.id === faceId);
    if (faceIndex >= 0) return { sheet, face: sheet.faces[faceIndex], faceIndex };
  }
  return undefined;
}

// ---- Block operations ----

export interface InsertPosition {
  faceId: string;
  /** Container to insert into; omitted for the face itself. */
  parentId?: string;
  index: number;
}

export function insertBlock(pack: Pack, block: Block, at: InsertPosition): Pack {
  return produce(pack, (draft) => {
    const found = findFace(draft, at.faceId);
    if (!found) throw new Error(`Face ${at.faceId} not found`);
    let list = found.face.blocks;
    if (at.parentId) {
      const parent = searchList(list, at.parentId, undefined)?.block;
      if (!parent?.children) throw new Error(`Container ${at.parentId} not found`);
      list = parent.children;
    }
    list.splice(Math.max(0, Math.min(at.index, list.length)), 0, clone(block));
  });
}

export function removeBlock(pack: Pack, id: string): Pack {
  return produce(pack, (draft) => {
    const loc = findBlock(draft, id);
    if (loc) loc.list.splice(loc.index, 1);
  });
}

/** Moves a block, its children included, to a position counted once it is taken out. */
export function moveBlockTo(pack: Pack, id: string, at: InsertPosition): Pack {
  const loc = findBlock(pack, id);
  return loc ? insertBlock(removeBlock(pack, id), loc.block, at) : pack;
}

function withNewIds(block: Block): Block {
  const copy = { ...block, id: newId() } as Block;
  if (block.children) copy.children = block.children.map(withNewIds);
  return copy;
}

export function duplicateBlock(pack: Pack, id: string): { pack: Pack; id?: string } {
  let copyId: string | undefined;
  const next = produce(pack, (draft) => {
    const loc = findBlock(draft, id);
    if (!loc) return;
    const copy = withNewIds(loc.block);
    copyId = copy.id;
    loc.list.splice(loc.index + 1, 0, copy);
  });
  return { pack: next, id: copyId };
}

/** Moves a block up (-1) or down (+1) among its siblings. */
export function moveBlock(pack: Pack, id: string, delta: -1 | 1): Pack {
  return produce(pack, (draft) => {
    const loc = findBlock(draft, id);
    if (!loc) return;
    const to = loc.index + delta;
    if (to < 0 || to >= loc.list.length) return;
    const [block] = loc.list.splice(loc.index, 1);
    loc.list.splice(to, 0, block);
  });
}

export function updateParams(pack: Pack, id: string, patch: Record<string, unknown>): Pack {
  return produce(pack, (draft) => {
    const loc = findBlock(draft, id);
    if (loc) Object.assign(loc.block.params, clone(patch));
  });
}

/** Puts a new version of a block (same id) in its place. */
export function replaceBlock(pack: Pack, block: Block): Pack {
  return produce(pack, (draft) => {
    const loc = findBlock(draft, block.id);
    if (loc) loc.list[loc.index] = clone(block);
  });
}

// ---- Sheet and pack operations ----

export function updatePack(pack: Pack, patch: Partial<Omit<Pack, 'sheets' | 'id' | 'folder' | 'questFlap' | 'characterFlap'>>): Pack {
  return { ...pack, ...structuredClone(patch) };
}

export function updateData<K extends keyof PackData>(pack: Pack, kind: K, items: PackData[K]): Pack {
  return { ...pack, data: { ...pack.data, [kind]: clone(items) } };
}

export function setEffects(pack: Pack, id: string, effects: Block['effects']): Pack {
  return produce(pack, (draft) => {
    const loc = findBlock(draft, id);
    if (!loc) return;
    if (effects?.length) loc.block.effects = clone(effects);
    else delete loc.block.effects;
  });
}

/** Sets the effects of one option of a Choix. */
export function setOptionEffects(pack: Pack, id: string, index: number, effects: Effect[]): Pack {
  return produce(pack, (draft) => {
    const block = findBlock(draft, id)?.block;
    const option = block?.type === 'choice' ? block.params.options[index] : undefined;
    if (!option) return;
    if (effects.length) option.effects = clone(effects);
    else delete option.effects;
  });
}

/** Says whether an option of a Choix leads to the fight of an enemy: undefined when it does not. */
export function setOptionFight(pack: Pack, id: string, index: number, enemy: string, link: FightLink | undefined): Pack {
  return produce(pack, (draft) => {
    const block = findBlock(draft, id)?.block;
    const option = block?.type === 'choice' ? block.params.options[index] : undefined;
    if (!option) return;
    const fights = [...(option.fights ?? []).filter((f) => f.enemy !== enemy), ...(link ? [link] : [])];
    if (fights.length) option.fights = clone(fights);
    else delete option.fights;
  });
}

/**
 * A pack written when each one had its own creation sheet: that sheet
 * becomes the game's. The other steps keep their numbers. What points to
 * the data of the pack (environments, effects) is left out: the sheet is
 * read with every pack.
 */
export function creationToGame(pack: Pack, sheetId: string): Pack {
  const sheet = pack.sheets.find((s) => s.id === sheetId && s.role === 'creation');
  if (!sheet) return pack;
  const plain = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(plain);
    if (!value || typeof value !== 'object') return value;
    const item = value as { type?: string; ref?: string; label?: string };
    if (item.type === 'env') return { type: 'text', text: pack.data.environments.find((e) => e.id === item.ref)?.name ?? '', marks: ['bold'] };
    if (item.type === 'keyword') return { type: 'text', text: item.label ?? '', marks: ['bold'] };
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  };
  const own = (block: Block): Block => {
    const { effects: _effects, ...rest } = block;
    return { ...rest, params: plain(block.params), ...(block.children ? { children: block.children.map(own) } : {}) } as Block;
  };
  const steps = sheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === 'step').length;
  return {
    ...pack,
    sheets: pack.sheets.filter((s) => s !== sheet),
    firstStepNumber: pack.sheets[0] === sheet ? pack.firstStepNumber + steps : pack.firstStepNumber,
    creationSheet: { ...sheet, days: [], faces: sheet.faces.map((f) => ({ ...f, blocks: f.blocks.map(own) })) },
  };
}

/** Sets the proposals set aside on a block, or on one option of a Choix. */
export function setDismissed(pack: Pack, id: string, index: number | undefined, keys: string[]): Pack {
  return produce(pack, (draft) => {
    const block = findBlock(draft, id)?.block;
    const holder = index === undefined ? block : block?.type === 'choice' ? block.params.options[index] : undefined;
    if (!holder) return;
    if (keys.length) holder.dismissed = [...keys];
    else delete holder.dismissed;
  });
}

/** Moves an effect declared on the step of a Choix to one of its options: it is certain once the option is picked, unless it has a condition. */
export function moveEffectToOption(pack: Pack, id: string, index: number, effectIndex: number): Pack {
  return produce(pack, (draft) => {
    const loc = findBlock(draft, id);
    const option = loc?.block.type === 'choice' ? loc.block.params.options[index] : undefined;
    const effect = loc?.parent?.effects?.[effectIndex];
    if (!loc?.parent?.effects || !option || !effect) return;
    loc.parent.effects.splice(effectIndex, 1);
    if (!loc.parent.effects.length) delete loc.parent.effects;
    option.effects = [...(option.effects ?? []), effect.condition ? effect : { ...effect, certainty: 'always' }];
  });
}

export function addSheet(pack: Pack, sheet: Sheet, index = pack.sheets.length): Pack {
  return produce(pack, (draft) => {
    draft.sheets.splice(index, 0, clone(sheet));
  });
}

export function removeSheet(pack: Pack, sheetId: string): Pack {
  return produce(pack, (draft) => {
    draft.sheets = draft.sheets.filter((s) => s.id !== sheetId);
  });
}

export function moveSheet(pack: Pack, sheetId: string, toIndex: number): Pack {
  return produce(pack, (draft) => {
    const from = draft.sheets.findIndex((s) => s.id === sheetId);
    if (from < 0) return;
    const [sheet] = draft.sheets.splice(from, 1);
    draft.sheets.splice(Math.max(0, Math.min(toIndex, draft.sheets.length)), 0, sheet);
  });
}

export function updateSheet(pack: Pack, sheetId: string, patch: Partial<Pick<Sheet, 'days' | 'role' | 'item' | 'location' | 'condition' | 'name' | 'template'>>): Pack {
  return produce(pack, (draft) => {
    const sheet = draft.sheets.find((s) => s.id === sheetId);
    if (sheet) Object.assign(sheet, clone(patch));
  });
}

// ---- Days ----

/** « 2-4 », « 2, 3, 4 » or « 1 » → [2, 3, 4]. */
export function parseDays(input: string): number[] {
  const days = new Set<number>();
  for (const part of input.split(/[,;\s]+/).filter(Boolean)) {
    const range = part.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (range) {
      const [a, b] = [Number(range[1]), Number(range[2])].sort((x, y) => x - y);
      for (let d = a; d <= b && d - a < 100; d++) days.add(d);
    } else if (/^\d+$/.test(part)) {
      days.add(Number(part));
    }
  }
  return [...days].sort((a, b) => a - b);
}

/** [2, 3, 4] → « Jours 2–4 »; [1] → « Jour 1 ». */
export function formatDays(days: number[]): string {
  if (days.length === 0) return 'Sans jour';
  if (days.length === 1) return `Jour ${days[0]}`;
  const contiguous = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  return contiguous ? `Jours ${days[0]}–${days[days.length - 1]}` : `Jours ${days.join(', ')}`;
}

// ---- Generated: step numbers, folios, technical sheet ----

/** Step numbers, continuous over the pack in reading order. */
/** Every day header of the pack, by id: its day number. */
export function dayNumbers(pack: Pack): Map<string, number> {
  const out = new Map<string, number>();
  const visit = (b: Block) => {
    if (b.type === 'dayHeader') out.set(b.id, b.params.day);
    b.children?.forEach(visit);
  };
  for (const sheet of allSheets(pack)) for (const face of sheet.faces) face.blocks.forEach(visit);
  return out;
}

export function stepNumbers(pack: Pack): Map<string, number> {
  const numbers = new Map<string, number>();
  let n = pack.firstStepNumber;
  // The steps of the return and replacement sheets are numbered apart: R1, R2…, N1, N2… (see apartSteps).
  let r = 1;
  let replaced = 1;
  for (const sheet of readingSheets(pack)) {
    for (const face of sheet.faces) {
      for (const block of face.blocks) {
        if (block.type === 'step') numbers.set(block.id, sheet.role === 'return' ? r++ : sheet.role === 'replacement' ? replaced++ : n++);
      }
    }
  }
  return numbers;
}

/** Steps of the common creation sheet: numbered apart, from §0; no text of a pack sends to them. */
export function creationNumbers(pack: Pack): Map<string, number> {
  const steps = pack.creationSheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === 'step');
  return new Map(steps.map((b, i) => [b.id, i]));
}

/** Letter before the step numbers of a sheet numbered apart: R1 (return), N1 (replacement, « nouvelle feuille »). */
export const stepPrefix = (sheet: Pick<Sheet, 'role'> | undefined): string => (sheet?.role === 'return' ? 'R' : sheet?.role === 'replacement' ? 'N' : '');

/** Ids of the steps numbered apart from the others: R1, R2… on the return sheets, N1, N2… on the replacement sheets. */
export function apartSteps(pack: Pack): Set<string> {
  const out = new Set<string>();
  for (const sheet of pack.sheets) if (stepPrefix(sheet)) for (const face of sheet.faces) for (const b of face.blocks) if (b.type === 'step') out.add(b.id);
  return out;
}

/** Folio printed at the foot of a face: « Recto », « Face 2 »…; empty for the flaps. */
export function folio(sheet: Sheet, faceIndex: number): string {
  const template: { folio: boolean; folios?: readonly string[] } = TEMPLATES[sheet.template];
  if (!template.folio) return '';
  return template.folios?.[faceIndex] ?? faceLabels(sheet.template)[faceIndex] ?? '';
}

/** Name of a face for the author: « Face 2 », « Rabat quêtes ». */
export function faceName(sheet: Sheet, faceIndex: number): string {
  return faceLabels(sheet.template)[faceIndex] ?? '';
}

/** Step numbers and the steps themselves, in reading order (for renvois d'étape). */
export function listSteps(pack: Pack): { id: string; number: number; title: string }[] {
  const numbers = stepNumbers(pack);
  const out: { id: string; number: number; title: string }[] = [];
  for (const sheet of readingSheets(pack))
    for (const face of sheet.faces)
      for (const block of face.blocks)
        if (block.type === 'step') out.push({ id: block.id, number: numbers.get(block.id)!, title: block.params.title });
  return out;
}

/**
 * Fiche technique, computed: number of days and of sheets (the creation
 * sheet is not counted: Creuxval reads « 7 jours · 5 feuilles »). A hub's
 * days are those of its calendar: up to its last day.
 */
export function technicalSheet(pack: Pack): { days: number; sheets: number } {
  if (pack.type === 'hub') return { days: lastDay(pack), sheets: pack.sheets.length };
  const days = new Set([...pack.sheets.filter((s) => s.role === 'day').flatMap((s) => s.days), ...pack.data.events.map((e) => e.day)]);
  return { days: days.size, sheets: pack.sheets.filter((s) => s.role !== 'creation').length };
}

/**
 * Text of the Fiche technique:
 * linear « 7 jours · 5 feuilles · nouvelle règle : l'Obscur »;
 * hub « 6 jours · ville semi-ouverte · nouvelles règles : visites, logement, État de la ville »;
 * expedition « 5 jours + retour · nouvelle règle : la Brume ».
 */
export function technicalSheetText(pack: Pack): string {
  const { days, sheets } = technicalSheet(pack);
  const daysText = `${days} jour${days > 1 ? 's' : ''}`;
  const parts =
    pack.type === 'hub'
      ? [daysText, ...(pack.setting.trim() ? [pack.setting.trim()] : [])]
      : pack.type === 'expedition'
        ? [`${daysText}${pack.sheets.some((s) => s.role === 'return') ? ' + retour' : ''}`]
        : [daysText, `${sheets} feuille${sheets > 1 ? 's' : ''}`];
  const rule = pack.newRule.trim();
  if (rule) {
    const plural = /,| et /.test(rule);
    parts.push(`nouvelle${plural ? 's' : ''} règle${plural ? 's' : ''} : ${showRefs(rule, new Map([...stepNumbers(pack), ...dayNumbers(pack)]))}`);
  }
  return parts.join(' · ');
}
