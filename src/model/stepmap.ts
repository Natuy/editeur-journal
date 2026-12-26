/**
 * Carte des étapes: what each step requires, gives or consumes, generated
 * from the effects of the steps, their Balises de test, Blocs ennemis and
 * dice rolls. One column per numbered step, grouped by day; one row per
 * element, grouped as in the prototype.
 */
import { otherPack, type CampaignIndex } from './campaign';
import { ownEffects, printFaceName, printSheetName } from './hub';
import { richTexts } from './effects';
import { readingSheets, sheetEvent, sheetLocation, stepNumbers, stepPrefix } from './pack';
import { baseId, elementChoices, findElement, menuName, whoLabel } from './player';
import { toPlain } from './richtext';
import type { Block, Effect, EffectVerb, Pack, Sheet } from './types';

export interface MapColumn {
  stepId: string;
  number: number;
  title: string;
  /** Group of the column: « Création », « Jour 3 », « Bilan ». */
  group: string;
  sheetId: string;
  faceIndex: number;
  /** Header in place of « §N »: « R1 » on a return, « 1 R » for a face of a hub. */
  label?: string;
  /** The column is a whole face (hub), not a step: it opens the face. */
  wholeFace?: boolean;
}

/** Mark of a cell: + obtenu, − consommé, si requis, ± obtenu puis peut-être perdu. */
export type MapMark = 'gives' | 'consumes' | 'requires' | 'both';

export type MapCell =
  | { kind: 'mark'; mark: MapMark }
  /** Test, die roll or quantity (« ND 8 », « +2 à +4 »). */
  | { kind: 'chip'; text: string; style: 'test' | 'combat' | 'quantity' };

export interface MapRow {
  label: string;
  /** Cells by step id; empty columns have none. */
  cells: Map<string, MapCell>;
  /** Details shown on hover, by step id (quest step names). */
  notes?: Map<string, string>;
}

export interface MapGroup {
  title: string;
  rows: MapRow[];
}

export interface StepMap {
  columns: MapColumn[];
  groups: MapGroup[];
}

// ---- Columns ----

/** Steps in reading order, with their day and the blocks counted with them. */
export interface StepUnit {
  column: MapColumn;
  blocks: Block[];
}

export function groupOf(sheet: Sheet, day: number | undefined): string {
  if (sheet.role === 'creation') return 'Création';
  if (sheet.role === 'folder') return 'Bilan';
  // The other sheets: grouped by role.
  if (sheet.role === 'reference') return 'Référence';
  if (sheet.role === 'location') return 'Lieux';
  if (sheet.role === 'event') return 'Événements';
  if (sheet.role === 'return') return 'Retour';
  if (sheet.role === 'replacement') return 'Remplacements';
  return day !== undefined ? `Jour ${day}` : sheet.days.length ? `Jour ${sheet.days[0]}` : 'Jour';
}

/**
 * A step counts its own blocks, then the blocks that follow it on the face
 * up to the next step (a Table de résultats, a Bloc ennemi placed after it).
 * A face that starts without a step continues the last step of the sheet,
 * until a day header starts a new day.
 * An Encart de conséquences is counted with the step that follows it on the
 * face, or with the current step when none follows (« Pendant ta journée »).
 * Night lists are left out: their effects come back every night.
 */
export function stepUnits(pack: Pack): StepUnit[] {
  const numbers = stepNumbers(pack);
  const units: StepUnit[] = [];
  for (const sheet of [...pack.sheets, pack.folder]) {
    let day: number | undefined;
    // A step goes on over the next face until a new day starts (§11 is read on the recto and the verso).
    let current: StepUnit | undefined;
    sheet.faces.forEach((face, faceIndex) => {
      let pending: Block[] = [];
      for (const block of face.blocks) {
        if (block.type === 'dayHeader') {
          day = block.params.day;
          current = undefined;
        }
        if (block.type === 'nightList') continue;
        if (block.type === 'step') {
          current = {
            column: {
              stepId: block.id,
              number: numbers.get(block.id)!,
              title: block.params.title,
              group: groupOf(sheet, day),
              sheetId: sheet.id,
              faceIndex,
              ...(stepPrefix(sheet) ? { label: `${stepPrefix(sheet)}${numbers.get(block.id)}` } : {}),
            },
            blocks: [...pending, block],
          };
          pending = [];
          units.push(current);
        } else if (block.type === 'consequences') pending.push(block);
        else current?.blocks.push(block);
      }
      // An encart with no step after it on the face closes the current step.
      current?.blocks.push(...pending);
    });
  }
  return units;
}

/**
 * Columns of the map, sheet by sheet: the steps of a day sheet (« §3 »), the
 * faces of a location or an event, which are not read in order (« 1 R »,
 * « 1 V », « E2 R »). In a hub, the steps of the chemise are its departure.
 */
export function mapUnits(pack: Pack): StepUnit[] {
  const units: StepUnit[] = [];
  const steps = stepUnits(pack);
  const hub = pack.type === 'hub';
  for (const sheet of readingSheets(pack)) {
    if (sheet.role !== 'location' && sheet.role !== 'event' && !(hub && sheet.role === 'return')) {
      const own = steps.filter((u) => u.column.sheetId === sheet.id);
      units.push(...(hub && sheet === pack.folder ? own.map((u) => ({ ...u, column: { ...u.column, group: 'Départ' } })) : own));
      continue;
    }
    const code = sheet.role === 'location' ? String(sheetLocation(pack, sheet)?.number ?? '?') : sheet.role === 'event' ? sheetEvent(pack, sheet)?.code.trim() || '?' : 'R';
    sheet.faces.forEach((face, faceIndex) => {
      const blocks = face.blocks.filter((b) => b.type !== 'nightList');
      if (!blocks.length) return;
      const side = sheet.faces.length === 2 ? (faceIndex === 0 ? 'R' : 'V') : String(faceIndex + 1);
      units.push({
        column: {
          stepId: `face:${sheet.id}:${faceIndex}`,
          number: 0,
          title: `${printSheetName(pack, sheet)}, ${printFaceName(sheet, faceIndex)}`,
          group: groupOf(sheet, undefined),
          sheetId: sheet.id,
          faceIndex,
          label: `${code} ${side}`,
          wholeFace: true,
        },
        blocks,
      });
    });
  }
  return units;
}

/** Header of a column: « §3 », « R1 » on a return, « 1 R » for a face of a hub. */
export const columnLabel = (c: Pick<MapColumn, 'label' | 'number'>): string => c.label ?? `§${c.number}`;

// ---- Labels ----

const VOWEL = /^[aeiouyhâàéèêëîïôöûüœ]/i;

/** « de » before a name: « d'Agilité », « du silence », « des nids », « de la mine ». */
export function ofName(name: string): string {
  const n = name.trim();
  const article = /^(les|le|la|l')(\s+|(?<=')\s*)/i.exec(n);
  if (article) {
    const rest = n.slice(article[0].length);
    const a = article[1].toLowerCase();
    if (a === 'le') return `du ${rest}`;
    if (a === 'les') return `des ${rest}`;
    return `de ${a === 'la' ? 'la ' : "l'"}${rest}`;
  }
  return VOWEL.test(n) ? `d'${n}` : `de ${n}`;
}

/** Name without its leading article, for the combat chips: « Ver-Chantre ». */
function shortName(name: string): string {
  return name.trim().replace(/^(le|la|les)\s+|^l'\s*/i, '');
}

/** « sauvé, perdu ou abandonné ». */
function orList(items: string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ou ${items[items.length - 1]}`;
}

/** Signed quantity of a chip: consuming 3 reads « −3 ». */
function signed(verb: EffectVerb, quantity: string): string {
  const q = quantity.trim();
  if (/^[+−-]/.test(q)) return q.replace(/^-/, '−');
  return verb === 'consumes' ? `−${q}` : `+${q}`;
}

function markOf(verbs: Set<EffectVerb>): MapMark {
  if (verbs.has('givesMaybeRemoves') || (verbs.has('gives') && verbs.has('consumes'))) return 'both';
  if (verbs.has('gives')) return 'gives';
  if (verbs.has('consumes')) return 'consumes';
  return 'requires';
}

// ---- Rows ----

class RowSet {
  private rows = new Map<string, MapRow & { order: number }>();
  constructor(private makeLabel: (key: string) => string) {}
  row(key: string, order: number): MapRow {
    let row = this.rows.get(key);
    if (!row) {
      row = { label: this.makeLabel(key), cells: new Map(), order };
      this.rows.set(key, row);
    }
    return row;
  }
  list(): MapRow[] {
    return [...this.rows.values()].sort((a, b) => a.order - b.order).map(({ order: _o, ...row }) => row);
  }
}

/**
 * Effects of a unit, in the order they are declared. The cost of a failed
 * test or a lost fight is left out, as on the prototype's map: the map
 * shows what a step asks for and gives; the balance page shows those costs.
 */
function unitEffects(blocks: Block[]): Effect[] {
  const out: Effect[] = [];
  const visit = (b: Block) => {
    out.push(...ownEffects(b).filter((e) => e.condition?.kind !== 'testFailure' && e.condition?.kind !== 'combatLoss'));
    b.children?.forEach(visit);
  };
  blocks.forEach(visit);
  return out;
}

function addTo(row: MapRow, stepId: string, chips: string[], style: 'test' | 'combat' | 'quantity'): void {
  const unique = [...new Set(chips)];
  if (unique.length) row.cells.set(stepId, { kind: 'chip', text: unique.join(' · '), style });
}

/**
 * Generates the map from the pack. With the campaign, the elements of the
 * other packs the steps point to (the hub's landmarks an expedition
 * requires, the states a return sets) get their own rows.
 */
export function buildStepMap(pack: Pack, campaign?: CampaignIndex): StepMap {
  const units = mapUnits(pack);
  const data = pack.data;

  // The elements of a group have one row each: the cells say who.
  const rowName = (id: string) => {
    const element = elementChoices(data).find((e) => baseId(e.id) === id);
    return element ? menuName(element) : '?';
  };
  const whoIn = (id: string) => {
    const element = findElement(data, id);
    return element?.aim ? ` (${whoLabel(data, element.aim.group, element.aim.who)})` : '';
  };
  const tests = new RowSet((stat) => `Test ${ofName(rowName(stat))}`);
  const dice = new RowSet((die) => `Jet de ${die}`);
  let combat: MapRow | undefined;
  const statOrder = (stat: string, seen: number) => {
    const i = elementChoices(data).findIndex((e) => baseId(e.id) === stat);
    return i >= 0 ? i : elementChoices(data).length + seen;
  };

  // Tests, rolls and combats, read from the components.
  units.forEach((unit, u) => {
    const id = unit.column.stepId;
    const byStat = new Map<string, string[]>();
    const rolls = new Map<string, string[]>();
    const enemies: string[] = [];
    const visit = (b: Block, inEnemy: boolean) => {
      if (b.type === 'enemy') enemies.push(shortName(b.params.name));
      if (b.type === 'resultTable' && b.params.die && !inEnemy) rolls.set(b.params.die, [b.params.die]);
      b.children?.forEach((c) => visit(c, inEnemy || b.type === 'enemy'));
    };
    unit.blocks.forEach((b) => visit(b, false));
    for (const b of unit.blocks) {
      const texts = b.type === 'enemy' ? [] : richTexts(b);
      for (const rt of texts) {
        for (const item of rt) if (item.type === 'test') {
          const base = baseId(item.stat);
          (byStat.get(base) ?? byStat.set(base, []).get(base)!).push(`ND ${item.nd}${whoIn(item.stat)}`);
        }
        for (const m of toPlain(rt).matchAll(/\blance[sz]?\s+(\d+d\d+)/gi)) rolls.set(m[1], [m[1]]);
      }
    }
    for (const [stat, chips] of byStat) addTo(tests.row(stat, statOrder(stat, u)), id, chips, 'test');
    for (const [die, chips] of rolls) addTo(dice.row(die, u), id, chips, 'test');
    if (enemies.length) {
      combat ??= { label: 'Combat', cells: new Map() };
      addTo(combat, id, enemies, 'combat');
    }
  });

  // Effects, by target.
  const resources = new RowSet(() => '');
  const objects = new RowSet(() => '');
  const tracks = new RowSet(() => '');
  const quests = new RowSet(() => '');
  const landmarks = new RowSet(() => '');
  const echoes = new RowSet(() => '');
  /** Rows of the other packs, by pack: « Repères de Salicorne ». */
  const elsewhere = new Map<string, { title: string; rows: RowSet }>();
  const resourceList = [...elementChoices(data).map((e) => ({ id: baseId(e.id), name: menuName(e), object: e.object })), ...data.resources];
  // Each element says what its row shows (Creuxval: the quantities of the fatigue, nothing for the PV): the other quantities show on hover, and the balance page has them all.
  const mapOf = (id: string) => findElement(data, id)?.map ?? 'mark';
  let seen = 0;

  for (const unit of units) {
    const id = unit.column.stepId;
    const verbs = new Map<string, { row: MapRow; verbs: Set<EffectVerb>; quantities: string[] }>();
    for (const effect of unitEffects(unit.blocks)) {
      const t = effect.target;
      if (t.kind === 'resource' && mapOf(t.id) === 'none') continue;
      let row: MapRow | undefined;
      let note: string | undefined;
      if (t.pack) {
        const other = otherPack(campaign, t.pack);
        if (!other) continue;
        const what = { landmark: 'Repères', resource: 'Ressources', echo: 'Échos', track: 'Pistes', questStep: 'Quêtes' }[t.kind];
        const key = `${t.pack}\u0000${t.kind}`;
        const set = elsewhere.get(key) ?? elsewhere.set(key, { title: `${what} ${ofName(other.shortTitle)}`, rows: new RowSet(() => '') }).get(key)!;
        const d = other.data;
        let label: string | undefined;
        if (t.kind === 'landmark') label = d.landmarks.find((x) => x.id === t.id)?.name;
        else if (t.kind === 'resource') label = d.resources.find((x) => x.id === t.id)?.name;
        else if (t.kind === 'echo') {
          const item = d.echoes.find((x) => x.id === t.id);
          if (item) label = `${item.subject} : ${orList(item.outcomes)}`;
          if (t.outcome) note = t.outcome;
        }
        if (!label) continue;
        row = set.rows.row(t.id, seen++);
        row.label = label;
      } else if (t.kind === 'resource') {
        const i = resourceList.findIndex((r) => r.id === baseId(t.id));
        if (i < 0) continue;
        const r = resourceList[i];
        row = (r.object ? objects : resources).row(baseId(t.id), i);
        if (!effect.quantity.trim()) note = whoIn(t.id).slice(2, -1) || undefined;
        row.label = r.name;
      } else if (t.kind === 'track') {
        const i = data.tracks.findIndex((x) => x.id === t.id);
        if (i < 0) continue;
        row = tracks.row(t.id, i);
        row.label = data.tracks[i].name;
      } else if (t.kind === 'questStep') {
        const q = data.quests.findIndex((x) => x.steps.some((s) => s.id === t.id));
        if (q < 0) continue;
        const quest = data.quests[q];
        row = quests.row(quest.id, q);
        row.label = `Étapes ${ofName(quest.name)}`;
        note = quest.steps.find((s) => s.id === t.id)!.name;
      } else if (t.kind === 'landmark') {
        const l = data.landmarks.find((x) => x.id === t.id);
        if (!l) continue;
        // Landmarks read in the order they first appear.
        row = landmarks.row(t.id, seen++);
        row.label = l.name;
      } else if (t.kind === 'echo') {
        const i = data.echoes.findIndex((x) => x.id === t.id);
        if (i < 0) continue;
        const echo = data.echoes[i];
        row = echoes.row(t.id, i);
        row.label = `${echo.subject} : ${orList(echo.outcomes)}`;
        if (t.outcome) note = t.outcome;
      }
      if (!row) continue;
      const key = row.label + '\u0000' + t.kind + '\u0000' + (t.pack ?? '');
      const entry = verbs.get(key) ?? verbs.set(key, { row, verbs: new Set(), quantities: [] }).get(key)!;
      entry.verbs.add(effect.verb);
      if (effect.quantity.trim() && t.kind === 'resource') {
        const quantity = signed(effect.verb, effect.quantity) + whoIn(t.id);
        if (mapOf(t.id) === 'quantity') entry.quantities.push(quantity);
        else if (!row.notes?.get(id)?.split(', ').includes(quantity)) note = quantity;
      }
      if (note) (row.notes ??= new Map()).set(id, [row.notes?.get(id), note].filter(Boolean).join(', '));
    }
    for (const { row, verbs: v, quantities } of verbs.values()) {
      row.cells.set(id, quantities.length ? { kind: 'chip', text: quantities.join(' '), style: 'quantity' } : { kind: 'mark', mark: markOf(v) });
    }
  }

  const groups: MapGroup[] = [
    { title: 'Tests et combats', rows: [...tests.list(), ...dice.list(), ...(combat ? [combat] : [])] },
    { title: 'Ressources', rows: resources.list() },
    { title: 'Objets', rows: objects.list() },
    { title: 'Quêtes', rows: [...tracks.list(), ...quests.list()] },
    { title: 'Repères du pack', rows: landmarks.list() },
    { title: 'Échos (dos de la chemise)', rows: echoes.list() },
    ...[...elsewhere.values()].map((g) => ({ title: g.title, rows: g.rows.list() })),
  ].filter((g) => g.rows.length);
  return { columns: units.map((u) => u.column), groups };
}
