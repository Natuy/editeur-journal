/**
 * Équilibrage d'un hub et d'une campagne (lot 10): the game played many
 * times, with the dice.
 *
 * A hub is not read in order: each day, the simulation reads the event of
 * the day, then draws its visits among the open locations (one on day 1,
 * two the other days): the recto at the first visit, the verso after. A
 * campaign plays the hub, then each expedition and its return, in every
 * order of the expeditions, which are the same whatever the order: the
 * figures show how much easier the second one is.
 *
 * The rules are the prototype's, as on the rest of the balance page:
 * - an effect without condition happens always (certain) or one time in two
 *   (possible); on a test, with the chance of the test at the character's
 *   current characteristic; a spending happens only when the player has what
 *   it takes, unless it is certain;
 * - on a Choix whose options declare effects, the player picks one option at
 *   random among those they can pay for;
 * - a fight named by options is fought only when one of them is picked (and
 *   its test, if any, says so); one the player may avoid, one time in two;
 *   an effect « Si victoire » or « Si défaite » follows the fight played;
 * - a fight is played round by round with the current PV; a lost fight, or
 *   PV at 0, is a defeat: the player goes on with half their PV max;
 * - each player element follows its rules: a gauge or a row of boxes stops at
 *   its maximum (its excess costs another element, if it says so: fatigue
 *   above 10 costs PV).
 */
import { enemyOf, nightRowEffects, perCopy, playFight, random, testChance, amounts, type EnemyReading } from './balance';
import { playerResources } from './data';
import { shopEffects } from './hub';
import { lastDay, sheetEvent, sheetLocation } from './pack';
import { aimAt, findElement, isBurden, maxValue, testBonus, whoOf } from './player';
import { toPlain } from './richtext';
import { groupOf } from './stepmap';
import type { Block, Effect, EffectCondition, FightLink, NightRow, Pack, PackData, Sheet } from './types';

// ---- What a pack makes the player do ----

interface SimOption {
  effects: Effect[];
  fights: FightLink[];
}

type SimEvent =
  | { kind: 'effects'; effects: Effect[] }
  /** Choix: the effects of each option; the player picks one. */
  | { kind: 'choice'; options: SimOption[] }
  | { kind: 'fight'; id: string; enemy: EnemyReading; avoidable: boolean }
  | { kind: 'night'; rows: NightRow[]; effects: Map<NightRow, Effect[]> };

/** Events of some blocks, in reading order. */
function blockEvents(pack: Pack, blocks: Block[]): SimEvent[] {
  const out: SimEvent[] = [];
  const common = pack.nightRows;
  const visit = (b: Block) => {
    if (b.type === 'nightList') {
      const rows = [...(b.params.common ? common : []), ...b.params.rows];
      out.push({ kind: 'night', rows, effects: new Map(rows.map((r) => [r, nightRowEffects(r, pack)])) });
      return;
    }
    const effects = [...(b.effects ?? []), ...shopEffects(b)];
    if (effects.length) out.push({ kind: 'effects', effects });
    if (b.type === 'choice' && b.params.options.some((o) => o.effects?.length || o.fights?.length)) {
      const options = b.params.options.map((o): SimOption => ({ effects: o.effects ?? [], fights: o.fights ?? [] }));
      // « Ne rien faire » is an option too.
      if (toPlain(b.params.passOption).trim()) options.push({ effects: [], fights: [] });
      out.push({ kind: 'choice', options });
    }
    if (b.type === 'enemy') {
      const enemy = enemyOf(b, pack.data);
      if (enemy.attack && enemy.hp > 0) out.push({ kind: 'fight', id: b.id, enemy, avoidable: !!b.params.avoidable });
    }
    b.children?.forEach(visit);
  };
  blocks.forEach(visit);
  return out;
}

/** A pack read in order (linear pack or expedition): its events by group (« Jour 1 »…, « Bilan », « Retour »). */
interface Segment {
  group: string;
  events: SimEvent[];
}

function linearSegments(pack: Pack): Segment[] {
  // The chemise's review face is read before the return. The replacement sheets are read in the hub, only if it is visited again.
  const sheets = [...pack.sheets.filter((s) => s.role !== 'return' && s.role !== 'replacement'), pack.folder, ...pack.sheets.filter((s) => s.role === 'return')];
  const out: Segment[] = [];
  for (const sheet of sheets) {
    let day: number | undefined;
    for (const face of sheet.faces)
      for (const top of face.blocks) {
        if (top.type === 'dayHeader') day = top.params.day;
        const group = groupOf(sheet, day);
        const events = blockEvents(pack, [top]);
        if (!events.length) continue;
        const last = out[out.length - 1];
        if (last?.group === group) last.events.push(...events);
        else out.push({ group, events });
      }
  }
  return out;
}

/** A hub: its events, its locations (recto, verso) and its nights, to draw from. */
interface HubPlan {
  days: number;
  events: Map<number, SimEvent[]>;
  wholeDays: Set<number>;
  locations: { id: string; open: (day: number) => boolean; recto: SimEvent[]; verso: SimEvent[] }[];
  nights: SimEvent[];
}

const faceEvents = (pack: Pack, sheet: Sheet | undefined, i: number) => (sheet ? blockEvents(pack, sheet.faces[i]?.blocks ?? []) : []);

function hubPlan(pack: Pack): HubPlan {
  const days = Math.max(1, lastDay(pack));
  const events = new Map<number, SimEvent[]>();
  for (const sheet of pack.sheets.filter((s) => s.role === 'event')) {
    const e = sheetEvent(pack, sheet);
    // The recto is read that day, the verso the next morning: both count for the day.
    if (e) events.set(e.day, [...(events.get(e.day) ?? []), ...sheet.faces.flatMap((_, i) => faceEvents(pack, sheet, i))]);
  }
  // A day sheet is a whole day: it takes the place of the visits and the night.
  const wholeDays = new Set<number>();
  for (const sheet of pack.sheets.filter((s) => s.role === 'day')) {
    let day = sheet.days[0] ?? 1;
    for (const block of sheet.faces.flatMap((f) => f.blocks)) {
      if (block.type === 'dayHeader') day = block.params.day;
      wholeDays.add(day);
      events.set(day, [...(events.get(day) ?? []), ...blockEvents(pack, [block])]);
    }
  }
  const eventDay = new Map(pack.data.events.map((e) => [e.id, e.day]));
  const locations = pack.data.locations.map((l) => {
    const sheet = pack.sheets.find((s) => s.role === 'location' && sheetLocation(pack, s)?.id === l.id);
    const open =
      l.lockKind === 'day' ? (d: number) => d >= l.lockDay : l.lockKind === 'event' ? (d: number) => d >= (eventDay.get(l.lockEvent) ?? Infinity) : () => true;
    return { id: l.id, open, recto: faceEvents(pack, sheet, 0), verso: faceEvents(pack, sheet, 1) };
  });
  const nights = pack.sheets.filter((s) => s.role !== 'day').flatMap((s) => s.faces.flatMap((f) => blockEvents(pack, f.blocks.filter((b) => b.type === 'nightList'))));
  return { days, events, wholeDays, locations, nights };
}

// ---- One play ----

export const DEFEATS = 'sim:defeats';

/** The tests rolled in a step: whether each passed, and which copy of a group made it. */
type Rolls = Map<string, { passed: boolean; by: string }>;

class Play {
  values = new Map<string, number>();
  constructor(
    private rnd: () => number,
    /** The character sheet, common to every pack played. */
    private sheet: Pick<PackData, 'player'>,
  ) {
    for (const r of playerResources(sheet)) this.values.set(r.id, r.start);
    this.values.set(DEFEATS, 0);
    // A slot nobody holds at the start is given to a copy of its group, not yet posted if there is one.
    for (const slot of sheet.player.filter((e) => e.kind === 'slot')) {
      const copies = (sheet.player.find((e) => e.id === slot.group)?.copies ?? []).map((c) => c.id);
      const free = copies.filter((c) => ![...this.posts.values()].includes(c));
      const holder = slot.holder && copies.includes(slot.holder) ? slot.holder : this.pick(free.length ? free : copies);
      if (holder) this.posts.set(slot.id, holder);
    }
  }
  /** Who holds each slot, and who made the last test or attack. */
  private posts = new Map<string, string>();
  private actor?: string;
  /** The value keys an id stands for: one, or those of the copies it may be about. */
  private keys(id: string, actor = this.actor): string[] {
    const who = whoOf(id);
    const copies = who ? findElement(this.sheet, id)?.aim?.group.copies : undefined;
    if (!copies) return [id];
    const one = who === 'actor' ? actor : (this.posts.get(who) ?? (copies.some((c) => c.id === who) ? who : undefined));
    return one ? [aimAt(id, one)] : copies.map((c) => aimAt(id, c.id));
  }
  /** Who makes a test: the copy named, or the one with the best bonus. */
  private tester(id: string): string {
    return this.keys(id, undefined).reduce((best, k) => (this.bonus(k) > this.bonus(best) ? k : best));
  }
  get(key: string): number {
    return this.values.get(key) ?? 0;
  }
  private set(key: string, value: number): void {
    const element = findElement(this.sheet, key);
    const max = element && maxValue(element, (id) => this.get(id));
    if (element?.kind === 'gauge' && element.atZero === 'defeat' && value <= 0) {
      this.values.set(DEFEATS, this.get(DEFEATS) + 1);
      value = Math.ceil((max ?? element.start) / 2);
    }
    if (max !== undefined && value > max) {
      // Two gauges that would spill into each other: the excess is lost.
      if (element?.kind === 'gauge' && element.overflow && findElement(this.sheet, element.overflow)?.overflow !== key) this.set(element.overflow, this.get(element.overflow) - (value - max));
      value = max;
    }
    this.values.set(key, Math.max(0, value));
  }
  /** Bonus of a test on an element, at its current value. */
  private bonus(id: string): number {
    const element = findElement(this.sheet, id);
    return element ? testBonus(element, this.get(id)) : 1;
  }
  /** The pack's own resources start when the pack is opened. */
  open(pack: Pack): void {
    for (const r of pack.data.resources) if (!this.values.has(keyOf(pack, r.id))) this.values.set(keyOf(pack, r.id), r.start);
  }
  /**
   * Whether a condition holds. A test is rolled once for everything that
   * hangs on it (`rolls`); a fight not played here counts one time in two.
   */
  private holds(c: EffectCondition, rolls: Rolls): boolean {
    if ('enemy' in c) return this.rnd() < 0.5;
    const key = `${c.stat}|${c.nd}`;
    let passed = rolls.get(key);
    if (passed === undefined) {
      const by = this.tester(c.stat);
      passed = { passed: this.rnd() < testChance(this.bonus(by), c.nd), by: whoOf(by) };
      rolls.set(key, passed);
    }
    this.actor = passed.by || this.actor;
    return c.kind === 'testSuccess' ? passed.passed : !passed.passed;
  }
  private amount(e: Effect): number {
    const q = amounts(e.quantity);
    const lo = Math.min(...q);
    const hi = Math.max(...q);
    return lo + Math.floor(this.rnd() * (hi - lo + 1));
  }
  effects(pack: Pack, effects: Effect[], rolls: Rolls = new Map()): void {
    for (const e of effects) {
      if (e.target.kind !== 'resource' || e.verb === 'requires') continue;
      if (e.condition ? !this.holds(e.condition, rolls) : e.certainty !== 'always' && this.rnd() < 0.5) continue;
      const n = this.amount(e);
      const all = this.keys(e.target.id);
      // One copy among several: any that can lose that much, if there is one.
      const able = e.verb === 'consumes' ? all.filter((k) => this.get(k) >= n) : all;
      const picked = all.length > 1 && whoOf(e.target.id) !== 'all' ? [this.pick(able.length ? able : all)!] : all;
      for (const id of picked) {
        const key = keyOf(pack, id, e.target.pack);
        if (e.verb === 'consumes') {
          if (e.certainty !== 'always' && this.get(key) < n) continue;
          this.set(key, this.get(key) - n);
        } else if (e.verb === 'gives' || this.rnd() < 0.5) this.set(key, this.get(key) + n);
      }
    }
  }
  /** Losing PV or taking fatigue is not a price: it never closes an option. */
  private notAPrice(id: string): boolean {
    const element = findElement(this.sheet, id);
    return isBurden(element) || element?.atZero === 'defeat' || (!!element?.aim && element.kind === 'gauge');
  }
  /** One option at random, among those the player can pay for (any, when they can pay for none). */
  choose(pack: Pack, options: SimOption[]): SimOption | undefined {
    const payable = options.filter(({ effects }) => {
      const left = new Map<string, number>();
      return effects.every((e) => {
        if (e.target.kind !== 'resource' || e.verb === 'requires' || e.certainty !== 'always' || this.notAPrice(e.target.id)) return true;
        // The player pays with the copy that has the most.
        const richest = this.keys(e.target.id).reduce((best, k) => (this.get(k) > this.get(best) ? k : best));
        const key = keyOf(pack, richest, e.target.pack);
        const q = amounts(e.quantity);
        const value = (left.get(key) ?? this.get(key)) + (e.verb === 'consumes' ? -Math.max(...q) : Math.min(...q));
        left.set(key, value);
        return value >= 0;
      });
    });
    return this.pick(payable.length ? payable : options);
  }
  fight(enemy: EnemyReading): boolean {
    const by = this.tester(enemy.attack!.stat);
    this.actor = whoOf(by) || this.actor;
    if (!enemy.life) return true;
    const hurt = this.keys(enemy.life);
    const life = hurt.length > 1 ? this.pick(hurt)! : hurt[0];
    const result = playFight(enemy, { pv: this.get(life), stat: this.bonus(by), rollModifier: 0, damageBonus: 0, variant: false, preparation: false }, this.rnd);
    this.set(life, result.won ? result.pv : 0);
    return result.won;
  }
  night(pack: Pack, event: Extract<SimEvent, { kind: 'night' }>): void {
    // Mandatory rows always, optional ones one time in two, one row among the « l'un ou l'autre ».
    const either = event.rows.filter((r) => r.status === 'either');
    const chosen = either.length ? either[Math.floor(this.rnd() * either.length)] : undefined;
    for (const row of event.rows) {
      const take = row.status === 'mandatory' || (row.status === 'optional' && this.rnd() < 0.5) || row === chosen;
      if (take) this.effects(pack, (event.effects.get(row) ?? []).map((e) => ({ ...e, certainty: 'always' })));
    }
  }
  run(pack: Pack, events: SimEvent[]): void {
    const toCome = new Set(events.flatMap((ev) => (ev.kind === 'fight' ? [ev.id] : [])));
    const throughOption = new Set(events.flatMap((ev) => (ev.kind === 'choice' ? ev.options.flatMap((o) => o.fights.map((f) => f.enemy)) : [])));
    const chosen = new Set<string>();
    // What depends on a fight read further on waits for its outcome.
    const waiting = new Map<string, Effect[]>();
    const outcomes = new Map<string, boolean>();
    const read = (effects: Effect[], rolls?: Rolls) => {
      const now: Effect[] = [];
      for (const e of effects) {
        const c = e.condition;
        const enemy = c && 'enemy' in c ? c.enemy : undefined;
        if (enemy && outcomes.has(enemy)) {
          if (outcomes.get(enemy) === (c!.kind === 'combatWin')) now.push({ ...e, condition: undefined, certainty: 'always' });
        } else if (enemy && toCome.has(enemy)) waiting.set(enemy, [...(waiting.get(enemy) ?? []), e]);
        else now.push(e);
      }
      this.effects(pack, now, rolls);
    };
    for (const ev of events) {
      if (ev.kind === 'effects') read(ev.effects);
      else if (ev.kind === 'choice') {
        const option = this.choose(pack, ev.options);
        if (!option) continue;
        const rolls: Rolls = new Map();
        read(option.effects, rolls);
        for (const f of option.fights) if (!f.condition || this.holds(f.condition, rolls)) chosen.add(f.enemy);
      } else if (ev.kind === 'fight') {
        toCome.delete(ev.id);
        if (throughOption.has(ev.id) ? !chosen.has(ev.id) : ev.avoidable && this.rnd() < 0.5) continue;
        outcomes.set(ev.id, this.fight(ev.enemy));
        read(waiting.get(ev.id) ?? []);
      } else this.night(pack, ev);
    }
  }
  pick<T>(items: T[]): T | undefined {
    return items.length ? items[Math.floor(this.rnd() * items.length)] : undefined;
  }
}

/** Key of a resource in a play: a game resource, or a resource of a pack (a shared one keeps its hub's key). */
function keyOf(pack: Pack, id: string, other?: string): string {
  if (id.startsWith('game:')) return id;
  return `${other ?? pack.id}/${id}`;
}

// ---- Many plays ----

export interface SimPoint {
  /** 10th percentile, median, 90th percentile over the plays. */
  low: number;
  mid: number;
  high: number;
}

export interface SimSeries {
  key: string;
  name: string;
  points: SimPoint[];
}

export interface Simulation {
  /** Checkpoints: « Jour 1 »…, or « Salicorne », « Gué-Noir · retour »… */
  checkpoints: string[];
  series: SimSeries[];
  runs: number;
}

/** Collects the values at each checkpoint over the plays. */
class Recorder {
  checkpoints: string[] = [];
  private samples = new Map<string, number[][]>();
  private at = 0;
  start(): void {
    this.at = 0;
  }
  record(label: string, play: Play): void {
    if (this.checkpoints.length <= this.at) this.checkpoints.push(label);
    for (const [key, value] of play.values) {
      const rows = this.samples.get(key) ?? this.samples.set(key, []).get(key)!;
      (rows[this.at] ??= []).push(value);
    }
    this.at++;
  }
  result(names: Map<string, string>, runs: number, keep: (key: string) => boolean): Simulation {
    const pct = (xs: number[], p: number) => xs[Math.min(xs.length - 1, Math.floor(xs.length * p))];
    const series: SimSeries[] = [];
    for (const [key, rows] of this.samples) {
      if (!keep(key)) continue;
      const points = this.checkpoints.map((_, i) => {
        const xs = [...(rows[i] ?? [0])].sort((a, b) => a - b);
        return { low: pct(xs, 0.1), mid: pct(xs, 0.5), high: pct(xs, 0.9) };
      });
      series.push({ key, name: names.get(key) ?? key, points });
    }
    const order = [...names.keys()];
    series.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    return { checkpoints: this.checkpoints, series, runs };
  }
}

/** Names of the resources the packs touch, game resources first; the defeats last. */
function resourceNames(packs: Pack[]): { names: Map<string, string>; touched: Set<string> } {
  const names = new Map<string, string>();
  for (const r of playerResources(packs[0].data)) names.set(r.id, r.name);
  for (const p of packs) for (const r of p.data.resources) names.set(keyOf(p, r.id), r.name);
  names.set(DEFEATS, 'Défaites');
  const touched = new Set<string>([DEFEATS, ...packs[0].data.player.filter((e) => e.atZero === 'defeat').map((e) => e.id)]);
  for (const p of packs)
    for (const sheet of [...p.sheets, p.folder])
      for (const face of sheet.faces)
        for (const b of face.blocks)
          for (const ev of blockEvents(p, [b]))
            for (const e of ev.kind === 'effects' ? ev.effects : ev.kind === 'choice' ? ev.options.flatMap((o) => o.effects) : ev.kind === 'night' ? [...ev.effects.values()].flat() : [])
              if (e.target.kind === 'resource') for (const one of perCopy(e, p.data) as Effect[]) touched.add(keyOf(p, one.target.id, e.target.pack));
  return { names, touched };
}

function playHub(play: Play, pack: Pack, plan: HubPlan, onDay?: (day: number) => void): void {
  play.open(pack);
  const seen = new Set<string>();
  for (let day = 1; day <= plan.days; day++) {
    play.run(pack, plan.events.get(day) ?? []);
    if (plan.wholeDays.has(day)) {
      onDay?.(day);
      continue;
    }
    for (let v = 0; v < (day === 1 ? 1 : 2); v++) {
      const place = play.pick(plan.locations.filter((l) => l.open(day)));
      if (!place) break;
      play.run(pack, seen.has(place.id) ? place.verso : place.recto);
      seen.add(place.id);
    }
    const night = plan.nights[Math.min(day - 1, plan.nights.length - 1)];
    if (night) play.run(pack, [night]);
    onDay?.(day);
  }
}

/** A hub played `runs` times: values at the end of each day. */
export function simulateHub(pack: Pack, runs = 1000, seed = 1): Simulation {
  const plan = hubPlan(pack);
  const rnd = random(seed);
  const rec = new Recorder();
  for (let i = 0; i < runs; i++) {
    const play = new Play(rnd, pack.data);
    rec.start();
    playHub(play, pack, plan, (day) => rec.record(`Jour ${day}`, play));
  }
  const { names, touched } = resourceNames([pack]);
  return rec.result(names, runs, (k) => touched.has(k));
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest]));
}

export interface CampaignRun {
  /** Short titles of the expeditions, in the order played. */
  order: string[];
  simulation: Simulation;
}

/**
 * The hub, then its expeditions and their returns, in every order (up to
 * three expeditions; beyond, the order of the hub's list). Values at the
 * end of the hub, of each expedition's days and of each return.
 */
export function simulateCampaign(hub: Pack, expeditions: Pack[], runs = 1000, seed = 1): CampaignRun[] {
  const plan = hubPlan(hub);
  const segments = new Map(expeditions.map((e) => [e.id, linearSegments(e)]));
  const short = (p: Pack) => p.shortTitle.trim() || p.title;
  const orders = expeditions.length <= 3 ? permutations(expeditions) : [expeditions];
  const { names, touched } = resourceNames([hub, ...expeditions]);
  return orders.map((order) => {
    const rnd = random(seed);
    const rec = new Recorder();
    for (let i = 0; i < runs; i++) {
      const play = new Play(rnd, hub.data);
      rec.start();
      playHub(play, hub, plan);
      rec.record(short(hub), play);
      order.forEach((exp) => {
        play.open(exp);
        const segs = segments.get(exp.id)!;
        play.run(exp, segs.filter((s) => s.group !== 'Retour').flatMap((s) => s.events));
        rec.record(short(exp), play);
        const back = segs.filter((s) => s.group === 'Retour');
        if (back.length) {
          play.run(exp, back.flatMap((s) => s.events));
          rec.record(`${short(exp)} · retour`, play);
        }
      });
    }
    return { order: order.map(short), simulation: rec.result(names, runs, (k) => touched.has(k)) };
  });
}
