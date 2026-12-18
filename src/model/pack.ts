/**
 * Pure operations on a pack. Each returns a new pack and leaves its input
 * untouched, which keeps the undo history simple (a list of snapshots).
 */
import { TEMPLATES } from '../config/formats';
import { CATALOG } from './catalog';
import { emptyData } from './data';
import { newId } from './ids';
import type { Block, BlockParams, BlockType, Face, NightRow, Pack, PackData, Sheet, SheetRole, TemplateId } from './types';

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

export function createPack(): Pack {
  return {
    id: newId(),
    number: 1,
    title: 'Nouveau pack',
    synopsis: '',
    newRule: '',
    firstStepNumber: 0,
    nightRows: defaultNightRows(),
    data: emptyData(),
    sheets: [createSheet('double', 'day', [1])],
    questFlap: createQuestFlap(),
  };
}

/** Every sheet with faces to edit: the pack's sheets, then the quest flap. */
export function allSheets(pack: Pack): Sheet[] {
  return [...pack.sheets, pack.questFlap];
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

// ---- Sheet and pack operations ----

export function updatePack(pack: Pack, patch: Partial<Omit<Pack, 'sheets' | 'id' | 'questFlap'>>): Pack {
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

export function updateSheet(pack: Pack, sheetId: string, patch: Partial<Pick<Sheet, 'days' | 'role'>>): Pack {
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
export function stepNumbers(pack: Pack): Map<string, number> {
  const numbers = new Map<string, number>();
  let n = pack.firstStepNumber;
  for (const sheet of pack.sheets) {
    for (const face of sheet.faces) {
      for (const block of face.blocks) {
        if (block.type === 'step') numbers.set(block.id, n++);
      }
    }
  }
  return numbers;
}

/** Folio printed at the foot of a face: « Recto », « Face 2 »…; empty for the flap. */
export function folio(sheet: Sheet, faceIndex: number): string {
  if (!TEMPLATES[sheet.template].folio) return '';
  return faceLabels(sheet.template)[faceIndex] ?? '';
}

/** Name of a face for the author: « Face 2 », « Rabat quêtes ». */
export function faceName(sheet: Sheet, faceIndex: number): string {
  return faceLabels(sheet.template)[faceIndex] ?? '';
}

/** Step numbers and the steps themselves, in reading order (for renvois d'étape). */
export function listSteps(pack: Pack): { id: string; number: number; title: string }[] {
  const numbers = stepNumbers(pack);
  const out: { id: string; number: number; title: string }[] = [];
  for (const sheet of pack.sheets)
    for (const face of sheet.faces)
      for (const block of face.blocks)
        if (block.type === 'step') out.push({ id: block.id, number: numbers.get(block.id)!, title: block.params.title });
  return out;
}

/** Fiche technique, computed: number of days and sheets. */
export function technicalSheet(pack: Pack): { days: number; sheets: number } {
  const days = new Set(pack.sheets.flatMap((s) => s.days));
  return { days: days.size, sheets: pack.sheets.length };
}
