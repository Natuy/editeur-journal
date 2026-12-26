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
import { wordsOf } from './universe';
import { enemyCard, enemyCount } from './enemies';
import { ownEffects } from './hub';
import { effectTargetName, findResource, playerResources } from './data';
import { choiceOutcomes, optionEnemies, optionName, richTexts } from './effects';
import { stepNumbers } from './pack';
import { aimAt, baseId, elementChoices, elementName, findElement, groupLife, isOpenAim, lifeOf, maxValue, plainName, sheetElements, startValue, testAims, testBonus, whoNamed, whoOf, writtenForms } from './player';
import { toPlain } from './richtext';
import { columnLabel, groupOf, stepUnits } from './stepmap';
import type { Block, BlockOf, Effect, EnemyCombat, NightRow, Pack, PackData, PlayerElement, ResultRow, RichText } from './types';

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
  /** Effects of its step declared on its success and on its failure. Undefined where effects cannot be declared (encarts de défaite). */
  success?: Effect[];
  failure?: Effect[];
}

/** Every effect of some blocks and their children. */
export function blockEffects(blocks: Block[]): Effect[] {
  const out: Effect[] = [];
  const visit = (b: Block) => {
    out.push(...ownEffects(b));
    b.children?.forEach(visit);
  };
  blocks.forEach(visit);
  return out;
}

/** Effects declared on a test's success or failure, among the effects of its step. */
export function testConsequences(effects: Effect[], stat: string, nd: number, kind: 'testSuccess' | 'testFailure'): Effect[] {
  return effects.filter((e) => e.condition?.kind === kind && e.condition.stat === stat && e.condition.nd === nd);
}

/** Every Balise de test of the pack, in reading order: the steps, then the encarts de défaite. */
export function listTests(pack: Pack): TestUse[] {
  const out: TestUse[] = [];
  const units = stepUnits(pack);
  units.forEach((unit, u) => {
    const { stepId, number, title, group } = unit.column;
    // Consequences may be told in the Encart de conséquences of the next step.
    const next = units[u + 1]?.blocks.filter((b) => b.type === 'consequences') ?? [];
    const effects = blockEffects([...unit.blocks, ...next]);
    for (const b of unit.blocks)
      for (const rt of richTexts(b))
        for (const item of rt)
          if (item.type === 'test')
            out.push({
              stat: item.stat,
              nd: item.nd,
              where: `§${number} ${title}`,
              group,
              stepId,
              success: testConsequences(effects, item.stat, item.nd, 'testSuccess'),
              failure: testConsequences(effects, item.stat, item.nd, 'testFailure'),
            });
  });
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

/** A Bloc ennemi as the simulation uses it: its declared fight. */
export interface EnemyReading {
  id: string;
  name: string;
  hp: number;
  /** Player element that loses what the enemy inflicts; undefined: the sheet has none. */
  life?: string;
  /** 2d6 + stat ≥ threshold inflicts damage. Undefined while the fight is not declared. */
  attack?: { stat: string; threshold: number; damage: number };
  variant?: { label: string; threshold?: number; bonusDamage: number };
  preparation?: { label: string; boxes: number };
  /** Faces of the intention die. */
  dieFaces: number;
  intents: IntentRow[];
  rage?: { label: string; hpAtMost: number; bonusDamage: number };
  /** Rows of the intention table with no declared effect (« 3–4 »). */
  undeclared: string[];
  /** The author marked the declared fight as not fully describing it. */
  approximate: boolean;
}

const num = (s: string | undefined) => (s ? Number(s) : 0);

/** « 1–2 », « 3-4 », « 6 » → [from, to]; undefined for a named row (« Rage »). */
export function parseRange(range: string): [number, number] | undefined {
  const m = /^\s*(\d+)\s*(?:[–—-]\s*(\d+))?\s*$/.exec(range);
  return m ? [num(m[1]), m[2] ? num(m[2]) : num(m[1])] : undefined;
}

const landmarkName = (data: PackData, id: string) => data.landmarks.find((l) => l.id === id)?.name ?? '?';

/** The declared fight of a Bloc ennemi. */
export function enemyOf(block: BlockOf<'enemy'>, data: PackData): EnemyReading {
  // The card of a renvoi comes from the pack data; a group adds up the PV of its enemies (approximation: one intention a turn).
  const p = { ...block.params, ...enemyCard(block.params, data) };
  const group = enemyCount(block.params).count;
  const c = p.combat ?? null;
  const out: EnemyReading = {
    id: block.id,
    name: p.name,
    hp: p.hp * group,
    dieFaces: num(/^\s*1d(\d+)/i.exec(p.intentDie)?.[1]) || 6,
    intents: [],
    undeclared: [],
    approximate: !!c?.approximate || group > 1,
  };
  const life = (c?.life && findElement(data, c.life)?.id) || lifeOf(data)?.id;
  if (life) out.life = life;
  // Who attacks, or who is hit, is up to the player: the best bonus is assumed.
  if ((c && isOpenAim(data, c.stat)) || (life && isOpenAim(data, life))) out.approximate = true;
  if (c) {
    out.attack = { stat: c.stat, threshold: c.threshold, damage: c.damage };
    if (c.variant) out.variant = { label: landmarkName(data, c.variant.landmark), threshold: c.variant.threshold ?? undefined, bonusDamage: c.variant.bonusDamage };
    if (c.preparation)
      out.preparation = { label: `Si tu ${c.preparation.ifMissing ? "n'as pas" : 'as'} ${landmarkName(data, c.preparation.landmark)}`, boxes: c.preparation.boxes };
  }
  for (const row of p.intents) {
    const range = parseRange(row.range);
    if (!range) {
      if (row.state) out.rage = { label: row.range.trim(), ...row.state };
      else out.undeclared.push(row.range.trim() || '(sans plage)');
      continue;
    }
    if (!row.effect) out.undeclared.push(row.range.trim());
    out.intents.push({ from: range[0], to: range[1], text: toPlain(row.text), ...(row.effect ?? { damage: 0, heal: 0, nextAttack: 0 }) });
  }
  return out;
}

/** The text after the last keyword of a rich text, with the keyword. */
function afterKeyword(rt: RichText): { ref?: string; text: string } | undefined {
  let i = rt.length - 1;
  while (i >= 0 && rt[i].type !== 'keyword') i--;
  if (i < 0) return undefined;
  const kw = rt[i] as Extract<RichText[number], { type: 'keyword' }>;
  return { ref: kw.ref?.kind === 'landmark' ? kw.ref.id : undefined, text: toPlain(rt.slice(i + 1)) };
}

/**
 * A proposal for the fight of a Bloc ennemi, read in its text (« 2d6 +
 * Force ≥ 7 inflige 2 dégâts », « tu perds 3 PV », « regagne 2 PV »…), for
 * the author to check: the declaration, and the intention rows with their
 * effect. `unread`: what could not be read.
 */
export function proposeCombat(block: BlockOf<'enemy'>, data: PackData): { combat: EnemyCombat | null; intents: ResultRow[]; unread: string[] } {
  const p = block.params;
  const unread: string[] = [];
  let combat: EnemyCombat | null = null;
  const attackText = toPlain(p.attack);
  const a = /2d6\s*\+\s*([^≥>=]+?)\s*(?:≥|>=)\s*(\d+)[^.]*?(\d+)\s*dégâts?/iu.exec(attackText);
  // The elements that serve the tests come first: « Force » before an object of the same name.
  const named = (written: string) => {
    const same = (e: PlayerElement) => [e.name, plainName(e), ...writtenForms(e)].some((w) => w.trim().toLowerCase() === written.trim().toLowerCase());
    const id = (testAims(data).find(same) ?? sheetElements(data).find(same))?.id;
    // « Tir » alone does not say who: the copy already declared stands.
    const declared = p.combat?.stat ?? '';
    return id && whoOf(id) === 'any' && baseId(id) === baseId(declared) ? declared : id;
  };
  const stat = a && named(a[1]);
  if (a && stat) {
    const life = p.combat?.life ?? (lifeOf(data) ? undefined : groupLife(data)?.id);
    combat = { stat, ...(life ? { life } : {}), threshold: num(a[2]), damage: num(a[3]), variant: null, preparation: null };
    const v = afterKeyword(p.attack);
    const threshold = v && /(?:≥|>=)\s*(\d+)/.exec(v.text)?.[1];
    const bonus = v && /\+\s*(\d+)\s*dégâts?/.exec(v.text)?.[1];
    if (v?.ref && (threshold || bonus)) combat.variant = { landmark: v.ref, threshold: threshold ? num(threshold) : null, bonusDamage: num(bonus) };
    for (const line of p.preparation) {
      const boxes = /coche\s+(\d+)\s+cases?/i.exec(toPlain(line))?.[1];
      const kw = line.find((x) => x.type === 'keyword' && x.ref?.kind === 'landmark') as Extract<RichText[number], { type: 'keyword' }> | undefined;
      if (boxes && kw?.ref) {
        const before = toPlain(line.slice(0, line.indexOf(kw)));
        combat.preparation = { landmark: kw.ref.id, ifMissing: /n'as pas|n’as pas|sans/i.test(before), boxes: num(boxes) };
      }
    }
  } else if (attackText.trim()) unread.push(`Attaque : « ${attackText.trim()} »`);

  // What the enemy inflicts is written with the name of what wears down: « tu perds 3 PV », « perds 2 de coque ».
  const life = (p.combat?.life && findElement(data, p.combat.life)) || lifeOf(data) || groupLife(data);
  const lifeNames = (life ? [life.name, ...writtenForms(life)] : ['PV']).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const lost = new RegExp(`perds?\\s+(\\d+)\\s*(?:points? de |de |d')?(?:${lifeNames.join('|')})(?!\\p{L})`, 'iu');
  // Its own points go by the universe's word: « regagne 2 PV », « 3 Blindage ou moins ».
  const own = ['PV', wordsOf(data).enemyLife].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const few = new RegExp(`(\\d+)\\s*(?:points? de |de |d')?(?:${own})\\s+ou\\s+moins`, 'i');
  const regains = new RegExp(`regagne\\w*\\s+(\\d+)\\s*(?:points? de |de |d')?(?:${own})`, 'i');
  const intents = p.intents.map((row): ResultRow => {
    const text = toPlain(row.text);
    if (!parseRange(row.range)) {
      const at = few.exec(text)?.[1];
      const bonus = /\+\s*(\d+)\s*dégâts?/.exec(text)?.[1];
      if (at && bonus) return { ...row, state: { hpAtMost: num(at), bonusDamage: num(bonus) } };
      unread.push(`${row.range} : « ${text} »`);
      return row;
    }
    return {
      ...row,
      effect: {
        damage: num(lost.exec(text)?.[1]),
        heal: num(regains.exec(text)?.[1]),
        nextAttack: 0 - num(/prochaine attaque prend\s*[−-]\s*(\d+)/i.exec(text)?.[1]) || 0,
      },
    };
  });
  return { combat, intents, unread };
}

/**
 * The author writes a fight once: when the text of a Bloc ennemi changes,
 * what was declared as the text said it follows the new text; a value set
 * by hand, or a text that cannot be read, is left alone. Returns the
 * parameters to change with the text, if any.
 */
export function followCombat(before: BlockOf<'enemy'>, after: BlockOf<'enemy'>, data: PackData): Partial<BlockOf<'enemy'>['params']> {
  if (after.params.enemy) return {};
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const old = proposeCombat(before, data);
  const next = proposeCombat(after, data);
  const out: Partial<BlockOf<'enemy'>['params']> = {};
  const { combat, intents } = after.params;
  const textChanged = !same([before.params.attack, before.params.preparation], [after.params.attack, after.params.preparation]);
  if (textChanged && next.combat) {
    const { approximate, ...declared } = combat ?? ({} as EnemyCombat);
    if (!combat || !old.combat || sameCombat(declared, old.combat)) out.combat = approximate ? { ...next.combat, approximate } : next.combat;
  }
  const rows = intents.map((row, i) => {
    const was = before.params.intents[i];
    if (intents.length !== before.params.intents.length || (same(was.text, row.text) && was.range === row.range)) return row;
    const read = old.intents[i];
    const follows = parseRange(was.range) ? !was.effect || same(effectValues(was.effect), effectValues(read.effect)) : !was.state || same(was.state, read.state);
    return follows ? next.intents[i] : row;
  });
  if (!same(rows, intents)) out.intents = rows;
  return out;
}

const effectValues = (e: ResultRow['effect']) => e && [e.damage, e.heal, e.nextAttack || 0];
const sameCombat = (a: Omit<EnemyCombat, 'approximate'>, b: EnemyCombat) => {
  const values = (c: Omit<EnemyCombat, 'approximate'>) => [
    c.stat,
    c.threshold,
    c.damage,
    c.variant && [c.variant.landmark, c.variant.threshold, c.variant.bonusDamage],
    c.preparation && [c.preparation.landmark, c.preparation.ifMissing, c.preparation.boxes],
  ];
  return JSON.stringify(values(a)) === JSON.stringify(values(b));
};

/** The declared fight is what the text says (or the text says nothing readable). */
export function combatFollowsText(block: BlockOf<'enemy'>, data: PackData): boolean {
  const read = proposeCombat(block, data);
  const { combat, intents } = block.params;
  return (
    (!read.combat || (!!combat && sameCombat(combat, read.combat))) &&
    intents.every((row, i) => (parseRange(row.range) ? JSON.stringify(effectValues(row.effect)) === JSON.stringify(effectValues(read.intents[i].effect)) : !read.intents[i].state || JSON.stringify(row.state) === JSON.stringify(read.intents[i].state)))
  );
}

/** The options of the Choix read with an enemy (its step): each one may lead to its fight. */
export function optionsBefore(pack: Pack, enemyId: string): { choice: BlockOf<'choice'>; index: number }[] {
  const contains = (b: Block): boolean => b.id === enemyId || !!b.children?.some(contains);
  const unit = stepUnits(pack).find((u) => u.blocks.some(contains));
  const out: { choice: BlockOf<'choice'>; index: number }[] = [];
  const visit = (b: Block) => {
    if (b.type === 'choice') b.params.options.forEach((_, index) => out.push({ choice: b, index }));
    b.children?.forEach(visit);
  };
  unit?.blocks.forEach(visit);
  return out;
}

/** The enemies read with a Choix (its step): each option may lead to their fight. */
export function enemiesAfter(pack: Pack, choiceId: string): BlockOf<'enemy'>[] {
  const contains = (b: Block): boolean => b.id === choiceId || !!b.children?.some(contains);
  const out: BlockOf<'enemy'>[] = [];
  const visit = (b: Block) => {
    if (b.type === 'enemy') out.push(b);
    b.children?.forEach(visit);
  };
  stepUnits(pack)
    .find((u) => u.blocks.some(contains))
    ?.blocks.forEach(visit);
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
  /** PV lost in the worst tenth of all the fights, a lost fight costing every PV. */
  pvLostBadAll: number;
}

/** Small seeded generator: the same pack gives the same figures. */
export function random(seed: number): () => number {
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
 * Plays one fight. A round: the player attacks, then, if the enemy still
 * stands, its intention is rolled. A fight longer than 60 rounds is lost.
 * Returns the PV left (0 or less: lost) and the rounds played.
 */
export function playFight(enemy: EnemyReading, settings: CombatSettings, rnd: () => number): { pv: number; won: boolean; rounds: number } {
  const d = (faces: number) => 1 + Math.floor(rnd() * faces);
  const attack = enemy.attack!;
  const threshold = settings.variant && enemy.variant?.threshold ? enemy.variant.threshold : attack.threshold;
  const damage = attack.damage + settings.damageBonus + (settings.variant ? (enemy.variant?.bonusDamage ?? 0) : 0);
  let pv = settings.pv;
  let hp = Math.max(1, enemy.hp - (settings.preparation ? (enemy.preparation?.boxes ?? 0) : 0));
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
  return { pv, won: hp <= 0 && pv > 0, rounds: r };
}

/** Plays the fight many times (see playFight). */
export function simulateCombat(enemy: EnemyReading, settings: CombatSettings, runs = 4000, seed = 1): CombatResult | undefined {
  if (!enemy.attack || enemy.hp <= 0) return undefined;
  const rnd = random(seed);
  let wins = 0;
  let rounds = 0;
  const lost: number[] = [];
  const all: number[] = [];
  for (let run = 0; run < runs; run++) {
    const fight = playFight(enemy, settings, rnd);
    rounds += fight.rounds;
    if (fight.won) {
      wins++;
      lost.push(settings.pv - fight.pv);
    }
    all.push(fight.won ? settings.pv - fight.pv : settings.pv);
  }
  lost.sort((x, y) => x - y);
  all.sort((x, y) => x - y);
  return {
    win: wins / runs,
    rounds: rounds / runs,
    pvLost: lost.length ? lost.reduce((s, x) => s + x, 0) / lost.length : 0,
    pvLostBad: lost.length ? lost[Math.min(lost.length - 1, Math.floor(lost.length * 0.9))] : 0,
    pvLostBadAll: all[Math.min(all.length - 1, Math.floor(all.length * 0.9))],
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
      if (b.type === 'enemy') out.push({ enemy: enemyOf(b, pack.data), where: `§${numbers.get(unit.column.stepId)} ${unit.column.title}`, stepId: unit.column.stepId });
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
export function nightRowEffects(row: NightRow, pack: Pack): Effect[] {
  const resources = [...elementChoices(pack.data).map((e) => ({ id: e.id, element: e, names: [plainName(e), ...writtenForms(e)] })), ...pack.data.resources.map((r) => ({ id: r.id, element: undefined, names: [r.name] }))];
  const out: Effect[] = [];
  for (const m of row.effect.matchAll(/([+−-])\s*(\d+)\s+([\p{L}' ]+)(?:\(([^)]*)\))?/gu)) {
    const name = m[3].trim().toLowerCase();
    const r = resources.find((x) => x.names.some((n) => n.trim().toLowerCase() === name));
    if (!r) continue;
    // A night is everyone's, unless the row says who: « +1 PV (Mara) ».
    const who = r.element?.aim && ((m[4] && whoNamed(pack.data, r.element, m[4])) || 'all');
    out.push({
      verb: m[1] === '+' ? 'gives' : 'consumes',
      target: { kind: 'resource', id: who ? aimAt(r.id, who) : r.id },
      quantity: m[2],
      certainty: row.status === 'mandatory' ? 'always' : 'possible',
    });
  }
  return out;
}

/**
 * PV a declared fight costs, as an effect: from none to the loss of the
 * worst tenth of the fights (a lost fight costs every PV), at the start of
 * the game (starting characteristic and PV, no variant nor preparation).
 */
export function combatCost(block: BlockOf<'enemy'>, pack: Pack): Effect[] {
  const enemy = enemyOf(block, pack.data);
  const life = enemy.life ? findElement(pack.data, enemy.life) : undefined;
  if (!life) return [];
  const attack = enemy.attack && findElement(pack.data, enemy.attack.stat);
  const result = simulateCombat(enemy, { pv: startValue(life), stat: attack ? testBonus(attack, startValue(attack)) : 1, rollModifier: 0, damageBonus: 0, variant: false, preparation: false });
  if (!result || !result.pvLostBadAll) return [];
  const cost: Effect = { verb: 'consumes', target: { kind: 'resource', id: life.id }, quantity: `0 à ${result.pvLostBadAll}`, certainty: 'always' };
  return [block.params.combat?.approximate ? { ...cost, approximate: true } : cost];
}

/** What a Choix does option by option, the PV of the fights each one leads to included. */
function choiceFlow(block: BlockOf<'choice'>, enemies: ReadonlyMap<string, BlockOf<'enemy'>>, pack: Pack): FlowItem[] {
  const { options } = block.params;
  if (!options.some((o) => o.fights?.length)) return effectFlow(block);
  const outcomes = options.map((o) => [
    ...(o.effects ?? []),
    ...(o.fights ?? []).flatMap((f) => {
      const enemy = enemies.get(f.enemy);
      return enemy ? combatCost(enemy, pack).map((c): Effect => (f.condition ? { ...c, certainty: 'possible', condition: f.condition } : c)) : [];
    }),
  ]);
  return [...(block.effects ?? []), toPlain(block.params.passOption).trim() ? [...outcomes, []] : outcomes];
}

/** An effect read in order, or a Choix: the effects of each option, of which the player picks one. */
export type FlowItem = Effect | Effect[][];

/** The declared effects of a block, its options kept apart. */
export function effectFlow(block: Block): FlowItem[] {
  const outcomes = choiceOutcomes(block);
  return [...(block.effects ?? []), ...(outcomes ? [outcomes] : [])];
}

/**
 * What an effect on a group does to each copy: the same for all of them, or
 * maybe something when the copy is the player's choice, that of a slot or
 * the one who made the test. Other effects are left as they are.
 */
export function perCopy(item: FlowItem, data: PackData): FlowItem[] {
  const spread = (e: Effect): Effect[] => {
    const aim = e.target.kind === 'resource' && !e.target.pack ? findElement(data, e.target.id)?.aim : undefined;
    if (!aim || !isOpenAim(data, e.target.id)) return [e];
    const each = aim.who === 'all' ? e : { ...e, certainty: 'possible' as const, approximate: true };
    return (aim.group.copies ?? []).map((c) => ({ ...each, target: { ...e.target, id: aimAt(e.target.id, c.id) } }));
  };
  return Array.isArray(item) ? [item.map((effects) => effects.flatMap(spread))] : spread(item);
}

/**
 * Lowest value of a resource after an effect: only certain gains count, a
 * possible spending happens only when the player has what it takes. On a
 * Choix, the worst option they can pay for; below zero only when they can
 * pay for none.
 */
export function lowAfter(low: number, item: FlowItem, id: string): number {
  if (Array.isArray(item)) {
    const floor = Math.min(0, low);
    const values = item.map((effects) => effects.reduce((v, e) => lowAfter(v, e, id), low));
    const best = Math.max(...values);
    return best < floor ? best : Math.max(floor, Math.min(...values));
  }
  if (item.target.kind !== 'resource' || item.target.id !== id) return low;
  const q = amounts(item.quantity);
  if (item.verb === 'gives' && item.certainty === 'always') return low + Math.min(...q);
  if (item.verb !== 'consumes') return low;
  const left = low - Math.max(...q);
  return item.certainty === 'always' ? left : Math.min(low, Math.max(0, left));
}

/** Highest value of a resource after an effect: every gain counts, only certain spendings; on a Choix, the best option. */
export function highAfter(high: number, item: FlowItem, id: string): number {
  if (Array.isArray(item)) return Math.max(...item.map((effects) => effects.reduce((v, e) => highAfter(v, e, id), high)));
  if (item.target.kind !== 'resource' || item.target.id !== id) return high;
  const q = amounts(item.quantity);
  if (item.verb === 'gives' || item.verb === 'givesMaybeRemoves') return high + Math.max(...q);
  return item.verb === 'consumes' && item.certainty === 'always' ? high - Math.min(...q) : high;
}

export interface ResourceRange {
  id: string;
  name: string;
  start: number;
  /** Lowest and highest value at the end of each group (« Création », « Jour 1 »…). */
  ranges: { low: number; high: number; /** An approximate effect counted so far: the range may be off. */ approximate: boolean }[];
}

export interface ResourceCurve {
  groups: string[];
  resources: ResourceRange[];
}

/**
 * Range of each resource at the end of each day. Worst path: only certain
 * gains count and every spending happens (a possible one only when the
 * player has what it takes, as in the checks). Best path: every gain,
 * only certain spendings. A Choix counts for one option only (see lowAfter
 * and highAfter), with the fight it leads to; a fight the player may avoid
 * is a possible loss. The nights add their effects, those of the
 * common night rows included (« +2 fatigue » on an obligatory row is certain).
 */
export function resourceCurve(pack: Pack): ResourceCurve {
  const groups: string[] = [];
  const effects = new Map<string, FlowItem[]>();
  const add = (group: string, list: FlowItem[]) => {
    if (!effects.has(group)) {
      effects.set(group, []);
      groups.push(group);
    }
    effects.get(group)!.push(...list.flatMap((item) => perCopy(item, pack.data)));
  };
  const common = pack.nightRows.flatMap((r) => nightRowEffects(r, pack));
  const everyBlock = [...pack.sheets, pack.folder].flatMap((s) => s.faces.flatMap((f) => f.blocks));
  const throughOption = optionEnemies(everyBlock);
  const enemies = new Map<string, BlockOf<'enemy'>>();
  const collect = (b: Block) => {
    if (b.type === 'enemy') enemies.set(b.id, b);
    b.children?.forEach(collect);
  };
  everyBlock.forEach(collect);
  for (const sheet of [...pack.sheets, pack.folder]) {
    let day: number | undefined;
    for (const face of sheet.faces)
      for (const top of face.blocks) {
        if (top.type === 'dayHeader') day = top.params.day;
        const group = groupOf(sheet, day);
        const visit = (b: Block) => {
          add(group, b.type === 'choice' ? choiceFlow(b, enemies, pack) : effectFlow(b));
          if (b.type === 'enemy' && !throughOption.has(b.id))
            add(group, combatCost(b, pack).map((c): Effect => (b.params.avoidable ? { ...c, certainty: 'possible' } : c)));
          if (b.type === 'nightList') add(group, [...(b.params.common ? common : []), ...b.params.rows.flatMap((r) => nightRowEffects(r, pack))]);
          b.children?.forEach(visit);
        };
        visit(top);
      }
  }

  const ids = new Set<string>();
  for (const list of effects.values()) for (const e of list.flat(2)) if (e.target.kind === 'resource') ids.add(e.target.id);
  const resources: ResourceRange[] = [];
  for (const id of [...playerResources(pack.data).map((r) => r.id), ...pack.data.resources.map((r) => r.id)]) {
    if (!ids.has(id)) continue;
    const r = findResource(pack.data, id)!;
    let low = r.start;
    let high = r.start;
    let approximate = false;
    // A full row of boxes takes no more: what is gained above is lost.
    const element = findElement(pack.data, id);
    const top = element && element.kind === 'boxes' ? maxValue(element) : undefined;
    const ranges = groups.map((g) => {
      for (const item of effects.get(g)!) {
        if ([item].flat(2).some((e) => e.approximate && e.target.kind === 'resource' && e.target.id === id)) approximate = true;
        low = lowAfter(low, item, id);
        high = highAfter(high, item, id);
        if (top !== undefined) [low, high] = [Math.min(top, low), Math.min(top, high)];
      }
      return { low, high, approximate };
    });
    resources.push({ id, name: r.name, start: r.start, ranges });
  }
  return { groups, resources };
}

// ---- Conditions an effect may take ----

export interface ConditionChoice {
  value: string;
  label: string;
  condition?: Effect['condition'];
}

/** Value of an effect's « Certitude » menu: always, possible, or one of its conditions. */
export function conditionValue(e: Pick<Effect, 'certainty' | 'condition'>): string {
  const c = e.condition;
  if (!c) return e.certainty;
  return 'stat' in c ? `${c.kind}|${c.stat}|${c.nd}` : `${c.kind}|${c.enemy}`;
}

/**
 * What the « Certitude » menu offers for an effect of this block: always,
 * possible, and the success or failure of each test, the win or loss of
 * each fight, of its step (the step and the blocks read with it).
 */
export function conditionChoices(pack: Pack, blockId: string): ConditionChoice[] {
  const contains = (b: Block): boolean => b.id === blockId || !!b.children?.some(contains);
  const units = stepUnits(pack);
  const u = units.findIndex((x) => x.blocks.some(contains));
  // An Encart de conséquences tells what came of the previous step (« ↻ Ce que tu ne savais pas »): its tests and fights count too.
  const inConsequences = u >= 0 && units[u].blocks.some((b) => b.type === 'consequences' && contains(b));
  const blocks = u < 0 ? [] : [...(inConsequences && u > 0 ? units[u - 1].blocks : []), ...units[u].blocks];
  const tests = new Map<string, { stat: string; nd: number }>();
  const enemies: { id: string; name: string }[] = [];
  const visit = (b: Block) => {
    if (b.type === 'enemy') enemies.push({ id: b.id, name: b.params.name });
    b.children?.forEach(visit);
  };
  for (const b of blocks) {
    for (const rt of richTexts(b)) for (const item of rt) if (item.type === 'test') tests.set(`${item.stat}|${item.nd}`, { stat: item.stat, nd: item.nd });
    visit(b);
  }
  const out: ConditionChoice[] = [
    { value: 'always', label: 'Toujours' },
    { value: 'possible', label: 'Possible' },
  ];
  for (const t of tests.values()) {
    const name = elementName(t.stat, pack.data);
    out.push({ value: `testSuccess|${t.stat}|${t.nd}`, label: `Si réussite : ${name} ND ${t.nd}`, condition: { kind: 'testSuccess', ...t } });
    out.push({ value: `testFailure|${t.stat}|${t.nd}`, label: `Si échec : ${name} ND ${t.nd}`, condition: { kind: 'testFailure', ...t } });
  }
  for (const e of enemies) {
    out.push({ value: `combatWin|${e.id}`, label: `Si victoire : ${e.name}`, condition: { kind: 'combatWin', enemy: e.id } });
    out.push({ value: `combatLoss|${e.id}`, label: `Si défaite : ${e.name}`, condition: { kind: 'combatLoss', enemy: e.id } });
  }
  return out;
}

/** Label of a condition, for an effect whose test or fight may be gone from its step. */
export function conditionLabel(pack: Pack, c: NonNullable<Effect['condition']>): string {
  if ('stat' in c) return `${c.kind === 'testSuccess' ? 'Si réussite' : 'Si échec'} : ${elementName(c.stat, pack.data)} ND ${c.nd}`;
  const name = findEnemyName(pack, c.enemy);
  return `${c.kind === 'combatWin' ? 'Si victoire' : 'Si défaite'} : ${name ?? 'ennemi supprimé'}`;
}

function findEnemyName(pack: Pack, id: string): string | undefined {
  let name: string | undefined;
  const visit = (b: Block) => {
    if (b.id === id && b.type === 'enemy') name = b.params.name;
    b.children?.forEach(visit);
  };
  for (const sheet of [...pack.sheets, pack.folder]) for (const f of sheet.faces) f.blocks.forEach(visit);
  return name;
}

// ---- Approximate declarations ----

export interface Approximation {
  /** « §16 Le réveil », or the face for a block outside the steps. */
  where: string;
  /** « + Le Ver-Chantre : bercé · Si réussite : Esprit ND 9 », « Combat contre Le Ver-Chantre ». */
  what: string;
  /** Block to open. */
  blockId: string;
}

/**
 * Every effect and declared fight the author marked as not fully
 * describing what happens, in reading order: the figures that use them
 * are reminded of it.
 */
export function listApproximations(pack: Pack): Approximation[] {
  const units = stepUnits(pack);
  const out: Approximation[] = [];
  const whereOf = (b: Block, fallback: string) => {
    const contains = (x: Block): boolean => x === b || !!x.children?.some(contains);
    const unit = units.find((u) => u.blocks.some(contains));
    return unit ? `${columnLabel(unit.column)} ${unit.column.title}` : fallback;
  };
  for (const sheet of [...pack.sheets, pack.folder])
    sheet.faces.forEach((face, fi) => {
      const fallback = `${groupOf(sheet, sheet.days[0])} · face ${fi + 1}`;
      const visit = (b: Block) => {
        if (b.type === 'enemy' && b.params.combat?.approximate) out.push({ where: whereOf(b, fallback), what: `Combat contre ${b.params.name}`, blockId: b.id });
        for (const e of b.effects ?? []) if (e.approximate) out.push({ where: whereOf(b, fallback), what: effectSummary(pack, e), blockId: b.id });
        if (b.type === 'choice')
          b.params.options.forEach((o, i) => {
            for (const e of o.effects ?? []) if (e.approximate) out.push({ where: whereOf(b, fallback), what: `${optionName(b, i)} : ${effectSummary(pack, e)}`, blockId: b.id });
          });
        b.children?.forEach(visit);
      };
      face.blocks.forEach(visit);
    });
  return out;
}

const VERB_SYMBOLS: Record<Effect['verb'], string> = { gives: '+', consumes: '−', requires: 'si', givesMaybeRemoves: '±' };

/** « −3 Charges de la torche · Si échec : Agilité ND 7 ». */
export function effectSummary(pack: Pack, e: Effect): string {
  const q = e.quantity.trim().replace(/^[+−-]/, '');
  const head = `${VERB_SYMBOLS[e.verb]}${q ? `${q} ` : ' '}${effectTargetName(pack, e.target) ?? '?'}`;
  return e.condition ? `${head} · ${conditionLabel(pack, e.condition)}` : head;
}
