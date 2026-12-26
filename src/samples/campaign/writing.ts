/**
 * Helpers to write the example packs of the campaign (lots 8 and 9): steps,
 * lists, keywords and the references to the hub of Salicorne and to Creuxval.
 */
import { LEGACY_STATS } from '../../model/player';
import { createBlock } from '../../model/pack';
import { bold, crossEchoRef, crossKeyword, keyword, rich, text } from '../../model/richtext';
import type { Block, BlockParams, ChoiceOption, Effect, Inline, ListItem, NightRow, ResultRow, RichText } from '../../model/types';

export { bold, rich, text };

type Part = string | Inline;

export const step = (title: string, children: Block[], effects: Effect[] = []): Block => ({ ...createBlock('step', { title }), children, effects });
export const para = (...parts: Part[]) => createBlock('paragraph', { text: rich(...parts) });
export const list = (...items: RichText[]): Block => createBlock('list', { items: items.map((t): ListItem => ({ text: t, sub: [] })) });
/** Option of a Choix: its text, and what it does when the player picks it. */
export const option = (value: RichText, ...effects: Effect[]): ChoiceOption => ({ label: '', text: value, ...(effects.length ? { effects } : {}) });
export const choice = (prompt: RichText, ...options: ChoiceOption[]): Block => createBlock('choice', { prompt, options });
/** An option that leads to a fight, always or when its test fails. */
export const leadsTo = (value: ChoiceOption, enemy: Block, ...failed: [] | [stat: string, nd: number]): ChoiceOption => ({
  ...value,
  fights: [{ enemy: enemy.id, ...(failed.length ? { condition: { kind: 'testFailure' as const, stat: failed[0], nd: failed[1] } } : {}) }],
});
/** An effect that always happens (in an option: each time it is picked). */
export const sure = (effect: Effect): Effect => ({ ...effect, certainty: 'always' });
export const consequences = (title: string, children: Block[], effects: Effect[] = []): Block => ({ ...createBlock('consequences', { title }), children, effects });
export const endBanner = (title: string, instruction: string) => createBlock('endBanner', { title, instruction });
export const nightList = (rows: NightRow[], groupTitle = ''): Block => createBlock('nightList', { common: true, questTitle: '', rows: rows.map((r) => ({ ...r })), groupTitle });
export const hint = (value: string) => createBlock('turnHint', { text: text(value) });
export const dayHeader = (day: number, subtitle: string, environment: string, defeatSymbol: string) => createBlock('dayHeader', { day, subtitle, environment, defeatSymbol });
export const enemy = (params: Partial<BlockParams['enemy']>, children: Block[] = []): Block => ({ ...createBlock('enemy', params), ...(children.length ? { children } : {}) });
export const row = (range: string, value: RichText): ResultRow => ({ range, text: value });
/** Intention row with its declared effect: PV the player loses, modifier of the next attack, PV the enemy regains. */
export const intent = (range: string, value: RichText, damage = 0, nextAttack = 0, heal = 0): ResultRow => ({ range, text: value, effect: { damage, heal, nextAttack } });
/** Named state row (« Rage »): at `hpAtMost` PV or less, attacks inflict `bonusDamage` more. */
export const state = (range: string, value: RichText, hpAtMost: number, bonusDamage: number): ResultRow => ({ range, text: value, state: { hpAtMost, bonusDamage } });

/** Keyword of a landmark of the pack. */
export const lm = (label: string, id: string) => keyword(label, { kind: 'landmark', id });

/** The hub of Salicorne, as the expeditions refer to it. */
export const SALICORNE = { id: 'salicorne', title: 'Salicorne, la cité du sel', shortTitle: 'Salicorne' } as const;
/** Keyword of a landmark of Salicorne: « Contact au port (Salicorne) ». */
export const hubLm = (label: string, id: string) => crossKeyword(label, { kind: 'landmark', id, pack: SALICORNE.id }, SALICORNE.shortTitle);
/** Renvoi d'écho to Creuxval: « La mine : fermée (Le chant sous Creuxval) ». */
export const creuxval = (subject: string, outcome: string, echo: string) => crossEchoRef(subject, outcome, 'Le chant sous Creuxval', 'creuxval', echo);

export const gives = (id: string, kind: Effect['target']['kind'] = 'landmark', quantity = ''): Effect => ({ verb: 'gives', target: { kind, id }, quantity, certainty: 'possible' });
export const requires = (id: string, kind: Effect['target']['kind'] = 'landmark'): Effect => ({ verb: 'requires', target: { kind, id }, quantity: '', certainty: 'possible' });
export const hubRequires = (id: string): Effect => ({ verb: 'requires', target: { kind: 'landmark', id, pack: SALICORNE.id }, quantity: '', certainty: 'possible' });
export const consumes = (id: string, quantity: string, kind: Effect['target']['kind'] = 'resource'): Effect => ({ verb: 'consumes', target: { kind, id }, quantity, certainty: 'possible' });
export const onTest = (effect: Effect, kind: 'testSuccess' | 'testFailure', stat: string, nd: number): Effect => ({ ...effect, condition: { kind, stat: LEGACY_STATS[stat], nd } });
export const gold = (verb: 'gives' | 'consumes', quantity: string): Effect => ({ verb, target: { kind: 'resource', id: 'game:or' }, quantity, certainty: 'possible' });
/** An echo of Salicorne, ticked by a return. */
export const hubEcho = (id: string, outcome: string): Effect => ({ verb: 'gives', target: { kind: 'echo', id, outcome, pack: SALICORNE.id }, quantity: '', certainty: 'possible' });
export const hp = (quantity: string): Effect => ({ verb: 'consumes', target: { kind: 'resource', id: 'game:pv' }, quantity, certainty: 'possible' });
