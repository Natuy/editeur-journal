import { describe, expect, it } from 'vitest';
import { amounts, chance2d6, combatCost, conditionChoices, listApproximations, enemyOf, listEnemies, listTests, proposeCombat, resourceCurve, simulateCombat, testChance, type CombatSettings } from '../src/model/balance';
import { runChecks } from '../src/model/checks';
import { createBlock, findBlock } from '../src/model/pack';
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

  it('lists every test in reading order with its declared consequences', () => {
    const tests = listTests(pack);
    expect(tests[0]).toMatchObject({ stat: 'game:force', nd: 8, group: 'Jour 1' });
    // Ami d'Aubin and Carte de la mine, declared on the option of the Choix that holds the test.
    expect(tests[0].success!.map((e) => e.target.id)).toEqual(['lm001', 'lm002']);
    expect(tests[0].failure).toEqual([expect.objectContaining({ verb: 'consumes', target: { kind: 'resource', id: 'game:pv' }, quantity: '1' })]);
    expect(tests.at(-1)).toMatchObject({ stat: 'game:agilite', nd: 8, group: 'Encarts de défaite' });
    expect(tests.at(-1)!.success).toBeUndefined();
    expect(tests.length).toBe(8);
    // Every test of a step has its consequences declared.
    expect(tests.filter((t) => t.success && !t.success.length && !t.failure!.length)).toEqual([]);
  });

  it('uses the declared fights of the Rampeur and the Ver-Chantre', () => {
    const [rampeur, ver] = listEnemies(pack).map((e) => e.enemy);
    expect(rampeur).toMatchObject({ name: 'Rampeur', hp: 8, attack: { stat: 'game:force', threshold: 7, damage: 2 }, preparation: { label: "Si tu n'as pas Nid alerté", boxes: 2 }, undeclared: [] });
    expect(rampeur.intents.map((i) => [i.from, i.to, i.damage])).toEqual([[1, 2, 0], [3, 4, 2], [5, 6, 3]]);
    expect(ver).toMatchObject({ hp: 18, attack: { threshold: 8, damage: 2 }, variant: { label: 'Point faible', threshold: 7, bonusDamage: 1 }, rage: { hpAtMost: 8, bonusDamage: 1 }, undeclared: [] });
    expect(ver.intents.find((i) => i.from === 1)).toMatchObject({ damage: 1, nextAttack: -1 });
    expect(ver.intents.find((i) => i.from === 6)).toMatchObject({ heal: 2 });
  });

  it('raises no warning about fights or test consequences on Creuxval', () => {
    const messages = runChecks(pack).map((i) => i.message);
    expect(messages.filter((m) => /combat|test .* ND|intention/.test(m))).toEqual([]);
  });

  it('offers the tests and fights of the step as conditions, and those of the previous step in an Encart de conséquences', () => {
    const labels = (id: string) => conditionChoices(pack, id).map((c) => c.label);
    expect(labels('b01l')).toEqual(['Toujours', 'Possible', 'Si réussite : Force ND 8', 'Si échec : Force ND 8']);
    expect(labels('b034')).toContain('Si victoire : Rampeur');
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

  it('counts what each declared fight may cost in PV, a lost fight costing every PV', () => {
    const blocks = listEnemies(pack).map((e) => findBlock(pack, e.enemy.id)!.block as BlockOf<'enemy'>);
    const [rampeur, ver] = blocks.map((b) => combatCost(b, pack)[0]);
    expect(rampeur).toMatchObject({ verb: 'consumes', target: { id: 'game:pv' }, certainty: 'always' });
    // The Ver-Chantre is almost never beaten with the weapons: its fight may cost every PV.
    expect(ver.quantity).toBe('0 à 10');
    const pv = resourceCurve(pack).resources.find((r) => r.id === 'game:pv')!;
    expect(Math.min(...pv.ranges.map((r) => r.low))).toBeLessThan(0);
  });

  it('gives each resource a range per day, nights included', () => {
    const curve = resourceCurve(pack);
    expect(curve.groups).toEqual(['Jour 1', 'Jour 2', 'Jour 3', 'Jour 4', 'Jour 5', 'Jour 6', 'Jour 7', 'Bilan']);
    const or = curve.resources.find((r) => r.name === 'Or')!;
    expect(or.start).toBe(8);
    expect(or.ranges.every((x) => x.low <= x.high)).toBe(true);
    // « +2 fatigue » each night (obligatory row) raises the highest fatigue day after day.
    const fatigue = curve.resources.find((r) => r.name === 'Fatigue')!;
    expect(fatigue.ranges[1].high).toBeGreaterThan(fatigue.ranges[0].high + 1);
  });
});

describe('declaring a fight', () => {
  it('proposes a declaration read in the text, and says what it could not read', () => {
    const golem = createBlock('enemy', {
      name: 'Golem',
      hp: 6,
      attack: rich('Frappe-le avec ', keyword('Marteau'), '.'),
      intents: [{ range: 'Colère', text: rich('Il se fâche.') }],
      combat: null,
    }) as BlockOf<'enemy'>;
    const proposal = proposeCombat(golem, examplePack().data);
    expect(proposal.combat).toBeNull();
    expect(proposal.unread.length).toBe(2);
    expect(simulateCombat(enemyOf(golem, examplePack().data), base)).toBeUndefined();
  });

  it('counts an intention row without a declared effect as doing nothing, and says so', () => {
    const block = createBlock('enemy') as BlockOf<'enemy'>;
    const { effect: _e, ...bare } = block.params.intents[1];
    block.params.intents[1] = bare;
    const e = enemyOf(block, examplePack().data);
    expect(e.undeclared).toEqual(['3–4']);
    expect(e.intents[1].damage).toBe(0);
  });

  it('declares the fight of a new Bloc ennemi from its default text', () => {
    const block = createBlock('enemy') as BlockOf<'enemy'>;
    expect(proposeCombat(block, examplePack().data).combat).toEqual(block.params.combat);
    expect(proposeCombat(block, examplePack().data).intents).toEqual(block.params.intents);
  });
});

describe('approximate declarations', () => {
  const pack = examplePack();

  it('lists what the author marked as not fully describing what happens, in reading order', () => {
    expect(listApproximations(pack)).toEqual([
      { where: '§7 L\'eau noire', what: '−3 Charges de la torche · Si échec : Agilité ND 7', blockId: 'b02t' },
      { where: '§16 Le réveil', what: '+ Le Ver-Chantre : bercé · Si réussite : Esprit ND 9', blockId: 'b04o' },
      { where: '§16 Le réveil', what: 'Combat contre Le Ver-Chantre', blockId: 'b04q' },
    ]);
  });

  it('carries the warning into the figures that use them', () => {
    const tests = listTests(pack);
    expect(tests.find((t) => t.stat === 'game:esprit' && t.nd === 9 && t.where.startsWith('§16'))!.success!.some((e) => e.approximate)).toBe(true);
    expect(listEnemies(pack)[1].enemy.approximate).toBe(true);
    expect(listEnemies(pack)[0].enemy.approximate).toBe(false);
    const curve = resourceCurve(pack);
    const charges = curve.resources.find((r) => r.id === 'game:charges')!;
    const day3 = curve.groups.indexOf('Jour 3');
    // From the day of the approximate effect on, the range is flagged.
    expect(charges.ranges.map((r) => r.approximate)).toEqual(curve.groups.map((_, i) => i >= day3));
    // The Ver-Chantre's fight is approximate: so is the PV it may cost, from day 7 on.
    const pv = curve.resources.find((r) => r.id === 'game:pv')!;
    expect(pv.ranges[curve.groups.indexOf('Jour 7')].approximate).toBe(true);
    expect(pv.ranges[curve.groups.indexOf('Jour 6')].approximate).toBe(false);
  });
});
