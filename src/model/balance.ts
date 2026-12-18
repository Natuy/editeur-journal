/**
 * Équilibrage: what the dice make of the pack, computed from what the author
 * already wrote. Chances of each Balise de test, a simulation of each Bloc
 * ennemi (its attack and intentions are read in its text), and the range of
 * each resource day after day (read in the effects of the steps and in the
 * night rows).
 *
 * The game rules used here are the prototype's: a test or an attack is
 * 2d6 + characteristic, it succeeds when the total reaches the threshold;
 * the enemy's intention is rolled after the player's attack.
 */
import { findResource, GAME_RESOURCES } from './data';
import { richTexts } from './effects';
import { stepNumbers } from './pack';
import { toPlain } from './richtext';
import { groupOf, stepUnits } from './stepmap';
import type { Block, BlockOf, Effect, NightRow, Pack, RichText } from './types';

// ---- Dice ----

/** Chance that 2d6 reaches `target` (2d6 ≥ target). */
export function chance2d6(target: number): number {
  let ok = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= target) ok++;
  return ok / 36;
}

/** Chance of a test: 2d6 + characteristic + modifier ≥ ND. */
export function testChance(stat: number, nd: number, modifier = 0): number {
  return chance2d6(nd - stat - modifier);
}

// ---- Tests ----

export interface TestUse {
  stat: string;
  nd: number;
  /** « §4 Les rumeurs », « Encart de défaite ◆ ». */
  where: string;
  group: string;
  /** Step to open, when the test is in a step. */
  stepId?: string;
}

/** Every Balise de test of the pack, in reading order: the steps, then the encarts de défaite. */
export function listTests(pack: Pack): TestUse[] {
  const out: TestUse[] = [];
  for (const unit of stepUnits(pack)) {
    const { stepId, number, title, group } = unit.column;
    for (const b of unit.blocks)
      for (const rt of richTexts(b))
        for (const item of rt) if (item.type === 'test') out.push({ stat: item.stat, nd: item.nd, where: `§${number} ${title}`, group, stepId });
  }
  for (const defeat of pack.data.defeats)
    for (const rt of defeat.text)
      for (const item of rt) if (item.type === 'test') out.push({ stat: item.stat, nd: item.nd, where: `${defeat.symbol} ${defeat.title}`, group: 'Encarts de défaite' });
  return out;
}

// ---- Enemies ----

export interface IntentRow {
  /** Faces of the die covered: [from, to]. */
  from: number;
  to: number;
  text: string;
  /** PV the player loses. */
  damage: number;
  /** PV the enemy regains. */
  heal: number;
  /** Modifier of the player's next attack (« ta prochaine attaque prend −1 »). */
  nextAttack: number;
}

export interface EnemyReading {
  name: string;
  hp: number;
  /** The attack as read: 2d6 + stat ≥ threshold inflicts damage. Undefined when not understood. */
  attack?: { stat: string; threshold: number; damage: number };
  /** « Avec Point faible, il suffit de ≥ 7 et tu infliges +1 dégât. » */
  variant?: { label: string; threshold?: number; bonusDamage: number };
  /** « Si tu n'as pas Nid alerté, coche 2 cases d'office » : boxes ticked before the fight. */
  preparation?: { label: string; boxes: number };
  /** Faces of the intention die. */
  dieFaces: number;
  intents: IntentRow[];
  /** Named state such as « Rage »: at `hpAtMost` PV or less, its attacks inflict +`bonusDamage`. */
  rage?: { label: string; hpAtMost: number; bonusDamage: number };
  /** What could not be read, shown to the author. */
  unread: string[];
}

const num = (s: string | undefined) => (s ? Number(s) : 0);

/** « 1–2 », « 3-4 », « 6 » → [from, to]; undefined for a named row (« Rage »). */
function parseRange(range: string): [number, number] | undefined {
  const m = /^\s*(\d+)\s*(?:[–—-]\s*(\d+))?\s*$/.exec(range);
  return m ? [num(m[1]), m[2] ? num(m[2]) : num(m[1])] : undefined;
}

/** The text after the last keyword of a rich text, with the keyword's label. */
function afterKeyword(rt: RichText): { label: string; text: string } | undefined {
  let i = rt.length - 1;
  while (i >= 0 && rt[i].type !== 'keyword') i--;
  if (i < 0) return undefined;
  const kw = rt[i] as Extract<RichText[number], { type: 'keyword' }>;
  return { label: kw.label, text: toPlain(rt.slice(i + 1)) };
}

export function readEnemy(block: BlockOf<'enemy'>): EnemyReading {
  const p = block.params;
  const unread: string[] = [];
  const out: EnemyReading = { name: p.name, hp: p.hp, dieFaces: num(/^\s*1d(\d+)/i.exec(p.intentDie)?.[1]) || 6, intents: [], unread };

  const attackText = toPlain(p.attack);
  const a = /2d6\s*\+\s*([\p{L}]+)\s*(?:≥|>=)\s*(\d+)[^.]*?(\d+)\s*dégâts?/iu.exec(attackText);
  if (a) out.attack = { stat: a[1], threshold: num(a[2]), damage: num(a[3]) };
  else if (attackText.trim()) unread.push(`Attaque : « ${attackText.trim()} »`);
  const v = afterKeyword(p.attack);
  if (v && out.attack) {
    const threshold = /(?:≥|>=)\s*(\d+)/.exec(v.text)?.[1];
    const bonus = /\+\s*(\d+)\s*dégâts?/.exec(v.text)?.[1];
    if (threshold || bonus) out.variant = { label: v.label, threshold: threshold ? num(threshold) : undefined, bonusDamage: num(bonus) };
  }

  for (const line of p.preparation) {
    const boxes = /coche\s+(\d+)\s+cases?/i.exec(toPlain(line))?.[1];
    if (boxes) out.preparation = { label: toPlain(line).trim(), boxes: num(boxes) };
  }

  for (const row of p.intents) {
    const text = toPlain(row.text);
    const range = parseRange(row.range);
    if (!range) {
      const at = /(\d+)\s*PV\s+ou\s+moins/i.exec(text)?.[1];
      const bonus = /\+\s*(\d+)\s*dégâts?/.exec(text)?.[1];
      if (at && bonus) out.rage = { label: row.range.trim(), hpAtMost: num(at), bonusDamage: num(bonus) };
      else unread.push(`${row.range} : « ${text} »`);
      continue;
    }
    out.intents.push({
      from: range[0],
      to: range[1],
      text,
      damage: num(/perds?\s+(\d+)\s*PV/i.exec(text)?.[1]),
      heal: num(/regagne\w*\s+(\d+)\s*PV/i.exec(text)?.[1]),
      nextAttack: -num(/prochaine attaque prend\s*[−-]\s*(\d+)/i.exec(text)?.[1]),
    });
  }
  return out;
}

export interface CombatSettings {
  /** PV of the player at the start of the fight. */
  pv: number;
  /** Value of the attack characteristic. */
  stat: number;
  /** Added to every attack roll (−2 in the Obscur without a torch charge). */
  rollModifier: number;
  /** Added to the damage of every hit (a trait). */
  damageBonus: number;
  /** The attack variant applies (the player has its landmark). */
  variant: boolean;
  /** The preparation applies (boxes ticked before the fight). */
  preparation: boolean;
}

export interface CombatResult {
  /** Share of fights won. */
  win: number;
  /** Average rounds of a fight. */
  rounds: number;
  /** Average PV lost in the fights won. */
  pvLost: number;
  /** PV lost in the worst tenth of the fights won (90th percentile). */
  pvLostBad: number;
}

/** Small seeded generator: the same pack gives the same figures. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_ROUNDS = 60;

/**
 * Plays the fight many times. A round: the player attacks, then, if the
 * enemy still stands, its intention is rolled. A fight longer than 60
 * rounds counts as lost.
 */
export function simulateCombat(enemy: EnemyReading, settings: CombatSettings, runs = 4000, seed = 1): CombatResult | undefined {
  if (!enemy.attack || enemy.hp <= 0) return undefined;
  const rnd = random(seed);
  const d = (faces: number) => 1 + Math.floor(rnd() * faces);
  const threshold = settings.variant && enemy.variant?.threshold ? enemy.variant.threshold : enemy.attack.threshold;
  const damage = enemy.attack.damage + settings.damageBonus + (settings.variant ? (enemy.variant?.bonusDamage ?? 0) : 0);
  const startHp = Math.max(1, enemy.hp - (settings.preparation ? (enemy.preparation?.boxes ?? 0) : 0));
  let wins = 0;
  let rounds = 0;
  const lost: number[] = [];
  for (let run = 0; run < runs; run++) {
    let pv = settings.pv;
    let hp = startHp;
    let next = 0;
    let r = 0;
    while (pv > 0 && hp > 0 && r < MAX_ROUNDS) {
      r++;
      if (d(6) + d(6) + settings.stat + settings.rollModifier + next >= threshold) hp -= damage;
      next = 0;
      if (hp <= 0) break;
      const face = d(enemy.dieFaces);
      const intent = enemy.intents.find((i) => face >= i.from && face <= i.to);
      if (!intent) continue;
      const rage = enemy.rage && hp <= enemy.rage.hpAtMost && intent.damage > 0 ? enemy.rage.bonusDamage : 0;
      pv -= intent.damage + rage;
      hp = Math.min(enemy.hp, hp + intent.heal);
      next = intent.nextAttack;
    }
    rounds += r;
    if (hp <= 0 && pv > 0) {
      wins++;
      lost.push(settings.pv - pv);
    }
  }
  lost.sort((x, y) => x - y);
  return {
    win: wins / runs,
    rounds: rounds / runs,
    pvLost: lost.length ? lost.reduce((s, x) => s + x, 0) / lost.length : 0,
    pvLostBad: lost.length ? lost[Math.min(lost.length - 1, Math.floor(lost.length * 0.9))] : 0,
  };
}

export interface EnemyUse {
  enemy: EnemyReading;
  where: string;
  stepId?: string;
}

/** Every Bloc ennemi of the pack, in reading order, with the step it belongs to. */
export function listEnemies(pack: Pack): EnemyUse[] {
  const out: EnemyUse[] = [];
  const numbers = stepNumbers(pack);
  for (const unit of stepUnits(pack)) {
    const visit = (b: Block) => {
      if (b.type === 'enemy') out.push({ enemy: readEnemy(b), where: `§${numbers.get(unit.column.stepId)} ${unit.column.title}`, stepId: unit.column.stepId });
      b.children?.forEach(visit);
    };
    unit.blocks.forEach(visit);
  }
  return out;
}

// ---- Resources day after day ----

/** Integer quantities of an effect: « +2 à +4 » → [2, 4]; « +1 ×3 » → [3]; none → [1]. */
export function amounts(quantity: string): number[] {
  const q = quantity.replace(/−/g, '-');
  const times = /×\s*(\d+)/.exec(q);
  const nums = [...q.replace(/×\s*\d+/, '').matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (!nums.length) return [1];
  return times ? nums.map((n) => n * Number(times[1])) : nums;
}

/** An effect read in the text of a night row: « +2 fatigue », « −3 fatigue », « +1 PV ». */
function nightRowEffects(row: NightRow, pack: Pack): Effect[] {
  const resources = [...GAME_RESOURCES, ...pack.data.resources];
  const out: Effect[] = [];
  for (const m of row.effect.matchAll(/([+−-])\s*(\d+)\s+([\p{L}' ]+)/gu)) {
    const name = m[3].trim().toLowerCase();
    const r = resources.find((x) => x.name.toLowerCase() === name);
    if (!r) continue;
    out.push({
      verb: m[1] === '+' ? 'gives' : 'consumes',
      target: { kind: 'resource', id: r.id },
      quantity: m[2],
      certainty: row.status === 'mandatory' ? 'always' : 'possible',
    });
  }
  return out;
}

export interface ResourceRange {
  id: string;
  name: string;
  start: number;
  /** Lowest and highest value at the end of each group (« Création », « Jour 1 »…). */
  ranges: { low: number; high: number }[];
}

export interface ResourceCurve {
  groups: string[];
  resources: ResourceRange[];
}

/**
 * Range of each resource at the end of each day. Worst path: only certain
 * gains count and every spending happens (a possible one only when the
 * player has what it takes, as in the checks). Best path: every gain,
 * only certain spendings. The nights add their effects, those of the
 * common night rows included (« +2 fatigue » on an obligatory row is certain).
 */
export function resourceCurve(pack: Pack): ResourceCurve {
  const groups: string[] = [];
  const effects = new Map<string, Effect[]>();
  const add = (group: string, list: Effect[]) => {
    if (!effects.has(group)) {
      effects.set(group, []);
      groups.push(group);
    }
    effects.get(group)!.push(...list);
  };
  const common = pack.nightRows.flatMap((r) => nightRowEffects(r, pack));
  for (const sheet of [...pack.sheets, pack.folder]) {
    let day: number | undefined;
    for (const face of sheet.faces)
      for (const top of face.blocks) {
        if (top.type === 'dayHeader') day = top.params.day;
        const group = groupOf(sheet, day);
        const visit = (b: Block) => {
          add(group, b.effects ?? []);
          if (b.type === 'nightList') add(group, [...(b.params.common ? common : []), ...b.params.rows.flatMap((r) => nightRowEffects(r, pack))]);
          b.children?.forEach(visit);
        };
        visit(top);
      }
  }

  const ids = new Set<string>();
  for (const list of effects.values()) for (const e of list) if (e.target.kind === 'resource') ids.add(e.target.id);
  const resources: ResourceRange[] = [];
  for (const id of [...GAME_RESOURCES.map((r) => r.id), ...pack.data.resources.map((r) => r.id)]) {
    if (!ids.has(id)) continue;
    const r = findResource(pack.data, id)!;
    let low = r.start;
    let high = r.start;
    const ranges = groups.map((g) => {
      for (const e of effects.get(g)!) {
        if (e.target.kind !== 'resource' || e.target.id !== id) continue;
        const q = amounts(e.quantity);
        const [min, max] = [Math.min(...q), Math.max(...q)];
        if (e.verb === 'gives') {
          if (e.certainty === 'always') low += min;
          high += max;
        } else if (e.verb === 'givesMaybeRemoves') high += max;
        else if (e.verb === 'consumes') {
          low = e.certainty === 'always' ? low - max : Math.min(low, Math.max(0, low - max));
          if (e.certainty === 'always') high -= min;
        }
      }
      return { low, high };
    });
    resources.push({ id, name: r.name, start: r.start, ranges });
  }
  return { groups, resources };
}
