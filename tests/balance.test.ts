import { describe, expect, it } from 'vitest';
import { amounts, chance2d6, listEnemies, listTests, readEnemy, resourceCurve, simulateCombat, testChance, type CombatSettings } from '../src/model/balance';
import { createBlock } from '../src/model/pack';
import { keyword, rich } from '../src/model/richtext';
import type { BlockOf } from '../src/model/types';
import { examplePack } from '../src/samples/creuxval/pack';

const base: CombatSettings = { pv: 10, stat: 1, rollModifier: 0, damageBonus: 0, variant: false, preparation: false };

describe('dice', () => {
  it('computes 2d6 ≥ target exactly', () => {
    expect(chance2d6(2)).toBe(1);
    expect(chance2d6(7)).toBeCloseTo(21 / 36);
    expect(chance2d6(12)).toBeCloseTo(1 / 36);
    expect(chance2d6(13)).toBe(0);
    // Test Force ND 8 with Force 1: 2d6 ≥ 7.
    expect(testChance(1, 8)).toBeCloseTo(21 / 36);
    expect(testChance(1, 8, -2)).toBeCloseTo(chance2d6(9));
  });

  it('reads effect quantities', () => {
    expect(amounts('+2 à +4')).toEqual([2, 4]);
    expect(amounts('')).toEqual([1]);
    expect(amounts('+1 ×3')).toEqual([3]);
  });
});

describe('Creuxval', () => {
  const pack = examplePack();

  it('lists every test in reading order, the encarts de défaite last', () => {
    const tests = listTests(pack);
    expect(tests[0]).toMatchObject({ stat: 'Force', nd: 8, group: 'Jour 1' });
    expect(tests.at(-1)).toMatchObject({ stat: 'Agilité', nd: 8, group: 'Encarts de défaite' });
    expect(tests.length).toBe(8);
  });

  it('reads the Rampeur and the Ver-Chantre from their text', () => {
    const [rampeur, ver] = listEnemies(pack).map((e) => e.enemy);
    expect(rampeur).toMatchObject({ name: 'Rampeur', hp: 8, attack: { stat: 'Force', threshold: 7, damage: 2 }, preparation: { boxes: 2 }, unread: [] });
    expect(rampeur.intents.map((i) => [i.from, i.to, i.damage])).toEqual([[1, 2, 0], [3, 4, 2], [5, 6, 3]]);
    expect(ver).toMatchObject({ hp: 18, attack: { threshold: 8, damage: 2 }, variant: { label: 'Point faible', threshold: 7, bonusDamage: 1 }, rage: { hpAtMost: 8, bonusDamage: 1 }, unread: [] });
    expect(ver.intents.find((i) => i.from === 1)).toMatchObject({ damage: 1, nextAttack: -1 });
    expect(ver.intents.find((i) => i.from === 6)).toMatchObject({ heal: 2 });
  });

  it('simulates fights: better odds with a higher characteristic or the preparation', () => {
    const rampeur = listEnemies(pack)[0].enemy;
    const weak = simulateCombat(rampeur, base)!;
    const strong = simulateCombat(rampeur, { ...base, stat: 3 })!;
    const prepared = simulateCombat(rampeur, { ...base, preparation: true })!;
    expect(weak.win).toBeGreaterThan(0.5);
    expect(strong.win).toBeGreaterThan(weak.win);
    expect(prepared.win).toBeGreaterThan(weak.win);
    expect(simulateCombat(rampeur, base)).toEqual(weak);
  });

  it('gives each resource a range per day, nights included', () => {
    const curve = resourceCurve(pack);
    expect(curve.groups).toEqual(['Création', 'Jour 1', 'Jour 2', 'Jour 3', 'Jour 4', 'Jour 5', 'Jour 6', 'Jour 7', 'Bilan']);
    const or = curve.resources.find((r) => r.name === 'Or')!;
    expect(or.start).toBe(8);
    expect(or.ranges.every((x) => x.low <= x.high)).toBe(true);
    // « +2 fatigue » each night (obligatory row) raises the highest fatigue day after day.
    const fatigue = curve.resources.find((r) => r.name === 'Fatigue')!;
    expect(fatigue.ranges[2].high).toBeGreaterThan(fatigue.ranges[1].high + 1);
  });
});

describe('reading an enemy', () => {
  it('says what it could not read', () => {
    const block = createBlock('enemy', {
      name: 'Golem',
      hp: 6,
      attack: rich('Frappe-le avec ', keyword('Marteau'), '.'),
      intents: [{ range: 'Colère', text: rich('Il se fâche.') }],
    }) as BlockOf<'enemy'>;
    const e = readEnemy(block);
    expect(e.attack).toBeUndefined();
    expect(e.unread.length).toBe(2);
    expect(simulateCombat(e, base)).toBeUndefined();
  });
});
