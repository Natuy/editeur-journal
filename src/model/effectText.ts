/**
 * The bridge between the printed text and the declared effects, so that the
 * author writes each thing once: `readTexts` reads the effects a text spells
 * out (« Si tu échoues, perds 1 PV »), `writeEffects` writes a sentence for
 * effects declared first, `compareEffects` tells where the two differ.
 * Nothing here changes the pack on its own: the editor only proposes.
 */
import { otherPack, type CampaignIndex } from './campaign';
import { conditionChoices, conditionValue } from './balance';
import { findResource, refName } from './data';
import { declaredEffects, richTexts } from './effects';
import { createBlock, findBlock, insertBlock, updateParams } from './pack';
import { getPath, patchAt } from './paths';
import { aimAt, baseId, elementChoices, findElement, isBurden, plainName, whoBefore, whoNamed, whoOf, writtenForms } from './player';
import { crossEchoRef, crossKeyword, echoRef, keyword, normalize, toPlain } from './richtext';
import { ofName, stepUnits } from './stepmap';
import type { Block, Effect, EffectCondition, EffectVerb, Inline, Pack, PackData, PlayerElement, RichText } from './types';

/** Where a quantity is written: a run of a text of a block. */
export interface QuantityPlace {
  blockId: string;
  path: string;
  run: number;
  start: number;
  end: number;
}

/** An effect read in a text. */
export interface Mention {
  effect: Effect;
  blockId: string;
  /** Set when the quantity is written in figures: it can be corrected in place. */
  at?: QuantityPlace;
}

interface Source {
  blockId: string;
  path: string;
  text: RichText;
  /** Amounts are read too (« perds 2 PV »), not only the keywords. */
  amounts: boolean;
  /** The text always applies: not one line of a list or of a result table. */
  certain: boolean;
}

// ---- Texts of a holder ----

/** The texts read for the effects of a block, its children included; the options of a Choix declare their own. */
function sourcesOf(block: Block): Source[] {
  const at = (path: string, text: RichText, certain = false): Source => ({ blockId: block.id, path, text, amounts: true, certain });
  let own: Source[];
  if (block.type === 'paragraph') own = [at('text', block.params.text, true)];
  else if (block.type === 'list') own = block.params.items.flatMap((item, i) => [at(`items.${i}.text`, item.text), ...item.sub.map((s, j) => at(`items.${i}.sub.${j}`, s))]);
  else if (block.type === 'resultTable') own = [...block.params.rows.map((r, i) => at(`rows.${i}.text`, r.text)), at('reroll', block.params.reroll)];
  else if (block.type === 'choice') own = [at('prompt', block.params.prompt), at('passOption', block.params.passOption)];
  // Shops, cards, enemies, nights: their amounts have their own fields. Only the keywords are read.
  else own = richTexts({ ...block, children: undefined } as Block).map((text) => ({ blockId: block.id, path: '', text, amounts: false, certain: false }));
  return [...own, ...(block.children ?? []).flatMap(sourcesOf)];
}

function optionSource(block: Block, option: number): Source[] {
  if (block.type !== 'choice' || !block.params.options[option]) return [];
  return [{ blockId: block.id, path: `options.${option}.text`, text: block.params.options[option].text, amounts: true, certain: true }];
}

// ---- Names of the resources and tracks, as written ----

/** A name typed by the author, singular or plural: « Éclats de cristal » also reads « éclat de cristal ». */
const namePattern = (name: string) =>
  flat(name)
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/s?(?= |$)/g, 's?');

/** Every form a player element is written in; « PV » is not read in « PV max ». */
function elementPattern(e: PlayerElement, player: PlayerElement[]): string {
  const forms = [...new Set([plainName(e), ...writtenForms(e)].map((w) => flat(w).trim()))].sort((a, b) => b.length - a.length);
  const longer = player.filter((o) => o !== e).flatMap((o) => forms.filter((f) => flat(plainName(o)).toLowerCase().startsWith(`${f.toLowerCase()} `)).map((f) => flat(plainName(o)).slice(f.length)));
  return `(?:${forms.map(namePattern).join('|')})${longer.length ? `(?!${longer.map(namePattern).join('|')})` : ''}`;
}

/** Same length as the source: positions in it stay valid. */
const flat = (value: string) => value.replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, "'");

interface Named {
  kind: 'resource' | 'track';
  id: string;
  pattern: string;
  /** Player element, for the turns of phrase its kind calls for. */
  element?: PlayerElement;
}

function namedElements(pack: Pack): Named[] {
  const { resources, tracks } = pack.data;
  const countdowns = tracks.filter((t) => t.countdown);
  // « 1 case d'Éveil » for « Éveil de l'aïeul », when no other track starts the same.
  const short = (name: string) => flat(name).trim().split(/ (?:de |du |des |d')/)[0].toLowerCase();
  const shortened = tracks.filter((t) => short(t.name).length > 3 && tracks.filter((o) => short(o.name) === short(t.name)).length === 1);
  // An element of a group is read for « au choix », unless the sentence says who.
  const player = elementChoices(pack.data);
  const out: Named[] = [
    ...resources.filter((r) => r.name.trim()).map((r) => ({ kind: 'resource' as const, id: r.id, pattern: namePattern(r.name) })),
    ...player.filter((e) => plainName(e).trim()).map((e) => ({ kind: 'resource' as const, id: e.id, pattern: elementPattern(e, player), element: e })),
    // « coche 1 case de Force », « barre 2 cases d'Archers ».
    ...player.filter((e) => e.kind === 'boxes' && plainName(e).trim()).map((e) => ({ kind: 'track' as const, id: e.id, pattern: elementPattern(e, player), element: e })),
    ...tracks.filter((t) => t.name.trim()).map((t) => ({ kind: 'track' as const, id: t.id, pattern: namePattern(t.name) })),
    ...shortened.map((t) => ({ kind: 'track' as const, id: t.id, pattern: namePattern(short(t.name)) })),
    // « 1 case du compte à rebours »: only when the pack has one.
    ...(countdowns.length === 1 ? [{ kind: 'track' as const, id: countdowns[0].id, pattern: 'compte à rebours' }] : []),
  ];
  // The longest first: « poudre noire » before « poudre ».
  return out.sort((a, b) => b.pattern.length - a.pattern.length);
}

// ---- Reading ----

const NUMBERS: Record<string, string> = { un: '1', une: '1', deux: '2', trois: '3', quatre: '4', cinq: '5' };
const NUMBER = `\\d+(?: à [+−-]?\\d+)?|${Object.keys(NUMBERS).join('|')}`;
const START = '(?<![\\p{L}\\d])';
const END = '(?![\\p{L}\\d])';

const LOSES = "donnes?-(?:lui|leur)|perds?|perdre|paie[sz]?|payer|dépenses?|retires?|retirer|barres?|barrer|enlèves?|consommes?|coûtent|coûte";
const GAINS = 'gagnes?|gagner|reçois|récupères?|récupérer|trouves?|ajoutes?|prends|obtiens|rapportent|rapporte|offrent|offre|donnent|donne';

/** Private-use characters stand for the inline components of a text. */
const FIRST_INLINE = 0xe000;

/** What the words so far say of the next ones. */
interface Reading {
  test?: { stat: string; nd: number };
  condition?: EffectCondition;
  /** « Réussite : » holds until the next such label, « si tu réussis » until the end of the sentence. */
  sticky: boolean;
}

function readSource(source: Source, named: Named[], data: PackData, enemy: string | undefined, state: Reading): Mention[] {
  // One string, with the run each position comes from.
  let value = '';
  const runs: { from: number; run: number; editable: boolean }[] = [];
  source.text.forEach((item, run) => {
    const own = item.type === 'text';
    runs.push({ from: value.length, run, editable: own });
    value += own ? flat(item.text) : item.type === 'keyword' && !item.ref ? flat(item.label) : String.fromCharCode(FIRST_INLINE + run);
  });
  const place = (start: number, end: number): QuantityPlace | undefined => {
    const r = runs.filter((x) => x.from <= start).at(-1)!;
    const next = runs[runs.indexOf(r) + 1]?.from ?? value.length;
    return r.editable && end <= next ? { blockId: source.blockId, path: source.path, run: r.run, start: start - r.from, end: end - r.from } : undefined;
  };

  const names = named.filter((n) => n.kind === 'resource');
  const tracks = named.filter((n) => n.kind === 'track');
  const group = (list: Named[]) => (list.length ? list.map((n) => `(?:${n.pattern})`).join('|') : '(?!)');
  const find = (list: Named[], written: string) => list.find((n) => new RegExp(`^(?:${n.pattern})$`, 'iu').test(written));
  const tokens = new RegExp(
    [
      `(?<end>[.!?…](?=\\s|$))`,
      `(?<always>${START}(?:dans tous les cas|quoi qu'il arrive)${END})`,
      `(?<success>${START}(?:si tu réussis|en cas de réussite|réussite)${END})`,
      `(?<failure>${START}(?:si tu échoues|en cas d'échec|échec)${END})`,
      `(?<win>${START}(?:si tu (?:gagnes|remportes) le combat|si tu l'emportes|en cas de victoire|victoire)${END})`,
      `(?<loss>${START}(?:si tu perds le combat|en cas de défaite|défaite)${END})`,
      // « ne perds pas », « leur fait perdre 3 PV »: not an effect on the player.
      `(?<none>${START}(?:n(?:e |')(?:\\p{L}+ )?(?:${LOSES}|${GAINS}|d?é?coches?)|(?:leur|lui) (?:fait|font) (?:perdre|gagner))${END})`,
      `(?<track>${START}(?<trackVerb>coches?|décoches?|effaces?|barres?) (?<cells>${NUMBER}) cases?(?: (?:de la|à la|de|du|au|des)| d'(?:une )?)? ?(?:« ?)?(?<trackName>${group(tracks)})(?: ?»)?${END})`,
      `(?<untick>${START}décoches?${END})`,
      `(?<tick>${START}coches?${END})`,
      `(?<amount>(?:(?<sign>[+−-]) ?|${START})(?<count>${NUMBER}) (?:points? de |de |d')?(?<name>${group(names)})${END}(?! (?:de (?:moins|plus|rançon|récompense)|d'avance)))`,
      `(?<loses>${START}(?:${LOSES})${END})`,
      `(?<gains>${START}(?:${GAINS})${END})`,
      `(?<hedge>${START}(?:si|s'il|sinon|sans|selon|sauf|jusqu'à|chaque|gratuit|peux|pourras|ou)${END})`,
      `(?<inline>[\\ue000-\\uf8ff])`,
    ].join('|'),
    'giu',
  );

  const quotes = [...value.matchAll(/«[^»]*»/g)].map((m) => [m.index, m.index + m[0].length]);
  const out: Mention[] = [];
  let sentence: Mention[] = [];
  let sentenceStart = 0;
  let hedged = !source.certain;
  let verb: { does: 'gives' | 'consumes'; word: string; end: number; used: boolean } | undefined;
  let tick: { verb: EffectVerb; end: number; used: boolean } | undefined;

  const add = (target: Effect['target'], does: EffectVerb, quantity: string, at?: QuantityPlace) => {
    const effect: Effect = { verb: does, target, quantity, certainty: 'possible' };
    if (does !== 'requires' && state.condition) effect.condition = state.condition;
    const mention: Mention = { effect, blockId: source.blockId };
    if (at) mention.at = at;
    sentence.push(mention);
  };
  /** The copy a sentence speaks of: « perds 2 PV (Mara) », « Mara perd 2 PV »; else the one already aimed at. */
  const aimed = (n: Named, start: number, end: number): string => {
    if (!n.element?.aim) return n.id;
    const after = /^ ?\(([^)]*)\)/.exec(value.slice(end))?.[1];
    return aimAt(n.id, (after && whoNamed(data, n.element, after)) || whoBefore(data, n.element, value.slice(sentenceStart, start)) || whoOf(n.id));
  };
  /** The end of a sentence settles whether what it says always happens. */
  const close = () => {
    for (const m of sentence) if (!hedged && !m.effect.condition && m.effect.verb !== 'requires') m.effect.certainty = 'always';
    out.push(...sentence);
    sentence = [];
    hedged = !source.certain;
    verb = tick = undefined;
    if (!state.sticky) state.condition = undefined;
  };
  const setCondition = (condition: EffectCondition | undefined, end: number) => {
    state.condition = condition;
    state.sticky = /^ ?:/.test(value.slice(end));
    if (!condition) hedged = true;
    verb = tick = undefined;
  };

  for (const m of value.matchAll(tokens)) {
    const g = m.groups!;
    const start = m.index;
    const end = start + m[0].length;
    if (g.end) {
      close();
      sentenceStart = end;
    }
    else if (g.always) {
      state.condition = undefined;
      state.sticky = false;
    } else if (g.success || g.failure) setCondition(state.test && { kind: g.success ? 'testSuccess' : 'testFailure', ...state.test }, end);
    else if (g.win || g.loss) setCondition(enemy ? { kind: g.win ? 'combatWin' : 'combatLoss', enemy } : undefined, end);
    else if (g.none) verb = tick = undefined;
    else if (g.hedge) hedged = true;
    else if (g.untick || g.tick) tick = { verb: g.tick ? 'gives' : 'consumes', end, used: false };
    else if (g.loses || g.gains) verb = { does: g.loses ? 'consumes' : 'gives', word: m[0].toLowerCase(), end, used: false };
    else if (g.inline) {
      const item = source.text[m[0].charCodeAt(0) - FIRST_INLINE] as Inline;
      if (item.type === 'test') {
        state.test = { stat: item.stat, nd: item.nd };
        if (!state.sticky) state.condition = undefined;
      }
      const target = targetOf(item);
      if (!target) continue;
      // « coche l'étape A et B »: the verb goes with the keywords that follow it.
      const gap = tick && value.slice(tick.end, start);
      const linked = tick && new RegExp(`^${tick.used ? ' ?(?:,|et|puis)' : ''} ?(?:(?:l'étape|la quête|le repère|l'écho|aussi|«|:) ?)*$`, 'iu').test(gap!);
      add(target, linked ? tick!.verb : 'requires', '');
      if (linked) tick = { ...tick!, end, used: true };
    } else if (source.amounts && !quotes.some(([a, b]) => start > a && start < b)) {
      const count = g.count ?? g.cells;
      const digits = /^\d/.test(count);
      const quantity = NUMBERS[count.toLowerCase()] ?? count.replace(/[+−-]/g, '');
      const from = start + m[0].indexOf(count);
      const at = digits ? place(from, from + count.length) : undefined;
      if (g.track) {
        const track = find(tracks, g.trackName);
        if (!track) continue;
        // Ticking takes away from a row that counts its free boxes, or that is struck out.
        const ticks = track.element?.counts === 'free' ? !/^(?:coche|barre)/i.test(g.trackVerb) : /^coche/i.test(g.trackVerb);
        add({ kind: track.element ? 'resource' : 'track', id: aimed(track, start, end) }, ticks ? 'gives' : 'consumes', quantity, at);
        continue;
      }
      const name = find(names, g.name);
      if (!name) continue;
      const before = value.slice(0, start);
      const gap = verb && value.slice(verb.end, start);
      const linked = verb && (verb.used ? /^ ?(?:,|et|puis) ?$/iu.test(gap!) : gap!.length <= 30 && !/[,;:]/.test(gap!));
      let does: EffectVerb | undefined;
      if (g.sign) does = g.sign === '+' ? 'gives' : 'consumes';
      else if (linked) {
        does = verb!.does;
        // A gauge that hurts when full is a cost: « coûte 1 de fatigue » adds some, « récupère 2 de fatigue » takes some away.
        if (isBurden(name.element) && /^(coût|récup)/.test(verb!.word)) does = does === 'gives' ? 'consumes' : 'gives';
        verb = { ...verb!, end, used: true };
        // An offer is not yet a gain.
        if (verb.word.startsWith('offr')) hedged = true;
      } else if (name.element?.money) {
        // A bare price: « Achète-lui la carte : 3 or », « il te la vend pour 3 or »; after « Réussite : », a gain.
        if (/: ?$/.test(before) && state.sticky && state.condition?.kind === 'testSuccess') does = 'gives';
        else if (source.path.startsWith('options.') ? /(?:^|: ?)$/.test(before) : false) does = 'consumes';
        else if (/(?:vend|achète|loue)[^.!?]*pour $/i.test(before)) does = 'consumes';
      }
      if (does) add({ kind: 'resource', id: aimed(name, start, end) }, does, quantity, at);
    }
  }
  close();
  state.condition = undefined;
  state.sticky = false;
  return out;
}

function targetOf(item: Inline): Effect['target'] | undefined {
  if (item.type === 'keyword' && item.ref?.kind === 'element') return { kind: 'resource', id: item.ref.id };
  if (item.type === 'keyword' && item.ref && item.ref.kind !== 'quest' && item.ref.kind !== 'element') return { kind: item.ref.kind, id: item.ref.id, ...(item.ref.pack ? { pack: item.ref.pack } : {}) };
  if (item.type === 'echoRef' && item.ref) return { kind: 'echo', id: item.ref, outcome: item.outcome, ...(item.packId ? { pack: item.packId } : {}) };
  return undefined;
}

/** The effects spelled out by the texts of a block, or of one option of a Choix. */
export function readTexts(pack: Pack, block: Block, option?: number): Mention[] {
  const named = namedElements(pack);
  const wins = conditionChoices(pack, block.id).flatMap((c) => (c.condition?.kind === 'combatWin' ? [c.condition.enemy] : []));
  const enemy = wins.length === 1 ? wins[0] : undefined;
  const state: Reading = { sticky: false };
  return (option === undefined ? sourcesOf(block) : optionSource(block, option)).flatMap((s) => readSource(s, named, pack.data, enemy, state));
}

// ---- Comparing ----

/** A text that does not say which copy it is about agrees with any. */
const sameTarget = (a: Effect['target'], b: Effect['target']) => a.kind === b.kind && (a.id === b.id || (whoOf(b.id) === 'any' && baseId(a.id) === baseId(b.id))) && a.pack === b.pack && (!a.outcome || !b.outcome || a.outcome === b.outcome);
const amountOf = (quantity: string) => quantity.trim().replace(/^[+−-]/, '');
const isNumber = (quantity: string) => /^\d+$/.test(amountOf(quantity));

/** The effect and the text speak of the same thing, whatever the quantity. */
function matches(effect: Effect, read: Effect): boolean {
  if (!sameTarget(effect.target, read.target)) return false;
  if (read.verb === 'requires' || (read.target.kind !== 'resource' && read.target.kind !== 'track')) return true;
  const verb = effect.verb === read.verb || effect.verb === 'givesMaybeRemoves';
  return verb && (!effect.condition || !read.condition || conditionValue(effect) === conditionValue(read));
}

/** The encarts that tell what came of a block: those counted with its step, and with the next one. */
function encartsAfter(pack: Pack, id: string): Block[] {
  const units = stepUnits(pack);
  const holds = (b: Block): boolean => b.id === id || !!b.children?.some(holds);
  const own = units.findIndex((u) => u.blocks.some(holds));
  return own < 0 ? [] : units.slice(own, own + 2).flatMap((u) => u.blocks.filter((b) => b.type === 'consequences' && b.id !== id));
}

export interface Comparison {
  /** Read in the text, not declared. */
  toDeclare: Mention[];
  /** Declared (index in the effects) with another quantity than the text's. */
  differing: { index: number; mention: Mention }[];
  /** Declared (indexes), not in the text, and the editor can write them. */
  toWrite: number[];
  /** Differences the author set aside, still there. */
  dismissed: number;
}

/**
 * Key of a difference set aside. It holds the quantities: when the text or
 * the effect changes, the difference is another one and shows again.
 */
export function differenceKey(kind: 'declare' | 'write' | 'differ', effect: Effect, declared = ''): string {
  const { kind: of, id, outcome = '', pack = '' } = effect.target;
  return [kind, effect.verb, of, id, outcome, pack, amountOf(effect.quantity), ...(kind === 'differ' ? [amountOf(declared)] : [])].join('|');
}

/**
 * Effects declared on another block that already count what this text says:
 * those of its step for an option; for an Encart de conséquences, those of
 * the step it is counted with and of the step before, whose choices it tells
 * the outcome of; for a step, those of its encarts. Declared twice, they
 * would count twice.
 */
function declaredElsewhere(pack: Pack, block: Block, option?: number): Effect[] {
  if (option !== undefined) return findBlock(pack, block.id)?.parent?.effects ?? [];
  const units = stepUnits(pack);
  const own = units.findIndex((u) => u.blocks.some((b) => b.id === block.id));
  if (own < 0) return [];
  const all = (b: Block): Effect[] => [...declaredEffects(b), ...(b.children ?? []).flatMap(all)];
  if (block.type !== 'consequences') return units[own].blocks.filter((b) => b.type === 'consequences' && b.id !== block.id).flatMap(all);
  return [...(units[own - 1]?.blocks ?? []), ...units[own].blocks].filter((b) => b.id !== block.id).flatMap(all);
}

/** Compares the effects of a block (or of one option of a Choix) with its texts. */
export function compareEffects(pack: Pack, block: Block, option?: number, campaign?: CampaignIndex): Comparison {
  const effects = (option === undefined ? block.effects : block.type === 'choice' ? block.params.options[option]?.effects : undefined) ?? [];
  const mentions = readTexts(pack, block, option);
  const differing: Comparison['differing'] = [];
  effects.forEach((effect, index) => {
    const same = mentions.filter((m) => m.effect.quantity && matches(effect, m.effect));
    if (same.length !== 1 || conditionValue({ ...effect, certainty: 'possible' }) !== conditionValue({ ...same[0].effect, certainty: 'possible' })) return;
    if (effects.filter((e) => matches(e, same[0].effect)).length !== 1) return;
    const [declared, read] = [amountOf(effect.quantity), same[0].effect.quantity];
    if (declared !== read && isNumber(read) && (!declared || isNumber(declared))) differing.push({ index, mention: same[0] });
  });
  const all = [...effects, ...declaredElsewhere(pack, block, option)];
  const toDeclare: Mention[] = [];
  for (const m of mentions) {
    if (differing.some((d) => d.mention === m)) continue;
    const covers = (e: Effect) => matches(e, m.effect) && (!isNumber(e.quantity) || !isNumber(m.effect.quantity) || amountOf(e.quantity) === m.effect.quantity);
    if (!all.some(covers) && !toDeclare.some((t) => covers(t.effect))) toDeclare.push(m);
  }
  const writable = option !== undefined || block.type === 'step' || block.type === 'consequences';
  const texts = option === undefined ? richTexts(block) : optionSource(block, option).map((s) => s.text);
  const plain = flat(texts.map((t) => toPlain(t)).join('\n') + (option === undefined ? `\n${JSON.stringify(block.children ?? [])}` : ''));
  const named = namedElements(pack);
  // A gain told later, on purpose, by an Encart de conséquences is not missing here.
  const later = encartsAfter(pack, block.id).flatMap((b) => readTexts(pack, b));
  const toldLater = (e: Effect) => later.some((m) => m.effect.verb !== 'requires' && amountOf(e.quantity) === m.effect.quantity && matches(e, { ...m.effect, condition: undefined }));
  const toWrite = effects.flatMap((e, i) => {
    if (!writable || toldLater(e) || mentions.some((m) => matches(e, m.effect)) || !effectPhrase(pack, e, campaign)) return [];
    // Named in a way the editor does not read (a shop's price, a turn of phrase): not missing.
    const pattern = named.find((n) => n.kind === e.target.kind && baseId(n.id) === baseId(e.target.id))?.pattern;
    return pattern && new RegExp(`${START}(?:${pattern})${END}`, 'iu').test(plain) ? [] : [i];
  });
  const holder = option === undefined ? block : block.type === 'choice' ? block.params.options[option] : undefined;
  const aside = new Set(holder?.dismissed);
  let dismissed = 0;
  const shown = (key: string) => (aside.has(key) ? (dismissed++, false) : true);
  return {
    toDeclare: toDeclare.filter((m) => shown(differenceKey('declare', m.effect))),
    differing: differing.filter((d) => shown(differenceKey('differ', d.mention.effect, effects[d.index].quantity))),
    toWrite: toWrite.filter((i) => shown(differenceKey('write', effects[i]))),
    dismissed,
  };
}

// ---- Writing ----

/** An effect in words, without its condition: « gagne 3 or », « coche Ami d'Aubin »; undefined when it cannot be said. */
export function effectPhrase(pack: Pack, effect: Effect, campaign?: CampaignIndex): RichText | undefined {
  const { target, verb } = effect;
  // What is required is worded by the author (« Si tu as… », « Sans… »): the test of it is the sentence itself.
  if (verb === 'requires') return undefined;
  const quantity = amountOf(effect.quantity);
  const say = (...parts: (string | Inline)[]): RichText => normalize(parts.map((p): Inline => (typeof p === 'string' ? { type: 'text', text: p } : p)));
  if (target.kind === 'resource' || target.kind === 'track') {
    const element = target.kind === 'resource' && !target.pack ? findElement(pack.data, target.id) : undefined;
    if (element?.kind === 'check' && !element.object && verb !== 'givesMaybeRemoves') return say(verb === 'gives' ? 'coche ' : 'décoche ', keyword(element.name, { kind: 'element', id: element.id }));
    if (!quantity || target.pack || verb === 'givesMaybeRemoves') return undefined;
    if (target.kind === 'track') {
      const track = pack.data.tracks.find((t) => t.id === target.id);
      return track && say(`${verb === 'gives' ? 'coche' : 'efface'} ${quantity} case${quantity === '1' ? '' : 's'} de « ${track.name} »`);
    }
    if (element?.kind === 'boxes') {
      const box = `${quantity} case${quantity === '1' ? '' : 's'} ${ofName(element.name)}`;
      if (element.counts === 'free') return say(`${verb === 'gives' ? 'efface' : 'barre'} ${box}`);
      return say(`${verb === 'gives' ? 'coche' : 'efface'} ${box}`);
    }
    if (element) {
      const who = element.aim ? element.name.slice(plainName(element).trim().length) : '';
      const [one, many] = writtenForms(element);
      const unit = quantity === '1' ? one : many;
      if (isBurden(element)) return say(`${verb === 'gives' ? '+' : '−'}${quantity} ${unit}${who}`);
      const vital = element.atZero === 'defeat' || (!!who && element.kind === 'gauge');
      const word = verb === 'gives' ? (vital ? 'récupère' : 'gagne') : vital ? 'perds' : element.money ? 'paie' : element.id === 'game:charges' ? 'barre' : 'retire';
      return say(`${word} ${quantity} ${unit}${who}`);
    }
    const resource = findResource(pack.data, target.id);
    if (!resource) return undefined;
    const lower = resource.name.charAt(0).toLowerCase() + resource.name.slice(1);
    return say(`${verb === 'gives' ? 'gagne' : 'retire'} ${quantity} ${quantity === '1' ? lower.replace(/s(?= |$)/, '') : lower}`);
  }
  const word = verb === 'consumes' ? 'décoche ' : 'coche ';
  const other = target.pack ? otherPack(campaign, target.pack) : undefined;
  if (target.pack && !other) return undefined;
  const data = (other ?? pack).data;
  if (target.kind === 'echo') {
    const echo = data.echoes.find((e) => e.id === target.id);
    if (!echo || !target.outcome) return undefined;
    return say(word, other ? crossEchoRef(echo.subject, target.outcome, other.title, other.id, echo.id) : echoRef(echo.subject, target.outcome, '', echo.id));
  }
  const name = refName(data, { kind: target.kind, id: target.id });
  if (!name) return undefined;
  const tag = other ? crossKeyword(name, { kind: target.kind, id: target.id, pack: other.id }, other.shortTitle) : keyword(name, { kind: target.kind, id: target.id });
  return say(word, ...(target.kind === 'questStep' ? ["l'étape "] : []), tag);
}

const CONDITIONS: Record<EffectCondition['kind'], string> = {
  testSuccess: 'Si tu réussis, ',
  testFailure: 'Si tu échoues, ',
  combatWin: 'En cas de victoire, ',
  combatLoss: 'En cas de défaite, ',
};

/** One sentence per condition: « Si tu réussis, coche Ami d'Aubin et gagne 3 or. » */
export function effectSentences(pack: Pack, effects: Effect[], campaign?: CampaignIndex): { condition?: EffectCondition; text: RichText; effects: Effect[] }[] {
  const groups = new Map<string, { condition?: EffectCondition; phrases: RichText[]; effects: Effect[] }>();
  for (const e of effects) {
    const phrase = effectPhrase(pack, e, campaign);
    if (!phrase) continue;
    const key = e.condition ? conditionValue(e) : '';
    const group = groups.get(key) ?? { condition: e.condition, phrases: [], effects: [] };
    group.phrases.push(phrase);
    group.effects.push(e);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ condition, phrases, effects: said }) => {
    const parts: Inline[] = condition ? [{ type: 'text', text: CONDITIONS[condition.kind] }] : [];
    phrases.forEach((p, i) => {
      if (i) parts.push({ type: 'text', text: i === phrases.length - 1 ? ' et ' : ', ' });
      parts.push(...p);
    });
    const text = normalize([...parts, { type: 'text', text: '.' }]);
    const first = text[0];
    if (first.type === 'text') text[0] = { ...first, text: first.text.charAt(0).toUpperCase() + first.text.slice(1) };
    return { condition, text, effects: said };
  });
}

function append(before: RichText, sentence: RichText): RichText {
  const plain = toPlain(before).trimEnd();
  const joint = !plain ? '' : /[.!?…»:;]$/.test(plain) ? ' ' : '. ';
  return normalize([...before, { type: 'text', text: joint }, ...sentence]);
}

/**
 * Writes effects in the text of an option, or in a paragraph of a step: the
 * one with the test they depend on, else the last one, else a new one.
 */
export function writeEffects(pack: Pack, blockId: string, option: number | undefined, effects: Effect[], campaign?: CampaignIndex): Pack {
  let next = pack;
  for (const { condition, text } of effectSentences(pack, effects, campaign)) {
    const block = findBlock(next, blockId)?.block;
    if (!block) return pack;
    if (option !== undefined) {
      const path = `options.${option}.text`;
      next = updateParams(next, blockId, patchAt(block.params, path, append(getPath(block.params, path) as RichText, text)));
      continue;
    }
    const sources = (block.children ?? []).filter((c) => c.type === 'paragraph' || c.type === 'list').flatMap(sourcesOf);
    const hasTest = (s: Source) => condition && 'stat' in condition && s.text.some((i) => i.type === 'test' && i.stat === condition.stat && i.nd === condition.nd);
    const target = sources.find(hasTest) ?? sources.filter((s) => s.path === 'text').at(-1);
    if (target) {
      const params = findBlock(next, target.blockId)!.block.params;
      next = updateParams(next, target.blockId, patchAt(params, target.path, append(target.text, text)));
    } else {
      const loc = findBlock(next, blockId)!;
      next = insertBlock(next, createBlock('paragraph', { text }), { faceId: loc.face.id, parentId: blockId, index: 0 });
    }
  }
  return next;
}

/** Replaces the quantity a text gives by another. */
export function correctQuantity(pack: Pack, at: QuantityPlace, quantity: string): Pack {
  const block = findBlock(pack, at.blockId)?.block;
  const text = block && (getPath(block.params, at.path) as RichText | undefined);
  const run = text?.[at.run];
  if (!block || !text || run?.type !== 'text') return pack;
  const fixed = text.map((i, n) => (n === at.run ? { ...run, text: run.text.slice(0, at.start) + amountOf(quantity) + run.text.slice(at.end) } : i));
  return updateParams(pack, at.blockId, patchAt(block.params, at.path, fixed));
}
