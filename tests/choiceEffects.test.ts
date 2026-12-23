/** Effects declared option by option in a Choix: the player picks one. */
import { describe, expect, it } from 'vitest';
import { listApproximations, lowAfter, highAfter, resourceCurve } from '../src/model/balance';
import { runChecks } from '../src/model/checks';
import { choiceOutcomes, declaredEffects } from '../src/model/effects';
import { compareEffects } from '../src/model/effectText';
import { parse, serialize } from '../src/model/file';
import { detachBlock } from '../src/model/library';
import { createBlock, createPack, findBlock, moveEffectToOption, setEffects, setOptionEffects, updateParams } from '../src/model/pack';
import { patchAt } from '../src/model/paths';
import { text } from '../src/model/richtext';
import { simulateHub } from '../src/model/simulation';
import { buildStepMap } from '../src/model/stepmap';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { varletPack } from '../src/samples/campaign/varlet';
import { examplePack } from '../src/samples/creuxval/pack';
import type { Block, BlockOf, Effect, EffectVerb, Pack, RichText } from '../src/model/types';

const OR = 'game:or';
const fx = (verb: EffectVerb, quantity: string, certainty: Effect['certainty'] = 'always', id = OR): Effect => ({ verb, target: { kind: 'resource', id }, quantity, certainty });

/** A linear pack whose first face holds a step with a Choix of these options. */
function packWith(options: Effect[][], step: Effect[] = [], passOption: RichText = []): { pack: Pack; choice: BlockOf<'choice'>; step: Block } {
  const pack = createPack('linear');
  const choice = createBlock('choice', { passOption, options: options.map((effects, i) => ({ label: `Option ${i + 1}`, text: text('…'), ...(effects.length ? { effects } : {}) })) }) as BlockOf<'choice'>;
  const block = { ...createBlock('step', { title: 'x' }), children: [choice], ...(step.length ? { effects: step } : {}) } as Block;
  pack.sheets[0].faces[0].blocks = [createBlock('dayHeader', { day: 1 }), block, createBlock('endBanner')];
  return { pack, choice, step: block };
}
const zero = (pack: Pack) => runChecks(pack).filter((i) => i.message.includes('sous zéro'));
const choiceIn = (pack: Pack, id: string) => pack.sheets[0].faces[0].blocks[1].children!.find((c) => c.id === id) as BlockOf<'choice'>;

describe('effects by option', () => {
  it('a Choix with no declared effect counts for nothing, as before', () => {
    const { choice } = packWith([[], []]);
    expect(choiceOutcomes(choice)).toBeUndefined();
    expect(declaredEffects(choice)).toEqual([]);
  });

  it('counts one option, never their sum: worst and best values', () => {
    const outcomes = [[fx('consumes', '3')], [fx('gives', '5')], [fx('consumes', '2'), fx('gives', '1')]];
    expect(lowAfter(8, outcomes, OR)).toBe(5);
    expect(highAfter(8, outcomes, OR)).toBe(13);
    const { pack } = packWith(outcomes);
    expect(resourceCurve(pack).resources.find((r) => r.id === OR)!.ranges[0]).toMatchObject({ low: 5, high: 13 });
  });

  it('the « ne rien faire » option is one more option, without effect', () => {
    const { choice } = packWith([[fx('gives', '2')]], [], text('Ne rien faire.'));
    expect(choiceOutcomes(choice)).toHaveLength(2);
    expect(lowAfter(8, choiceOutcomes(choice)!, OR)).toBe(8);
  });

  it('warns only when the player can pay for no option', () => {
    expect(zero(packWith([[fx('consumes', '50')], []]).pack)).toEqual([]);
    const { pack, choice } = packWith([[fx('consumes', '50')], [fx('consumes', '10')]]);
    expect(zero(pack)).toMatchObject([{ level: 'warning', blockId: choice.id }]);
    // The same spending outside a Choix always happens.
    expect(zero(packWith([[]], [fx('consumes', '50')]).pack)).toHaveLength(1);
  });

  it('two options never add up to a warning', () => {
    expect(zero(packWith([[fx('consumes', '5')], [fx('consumes', '6')]]).pack)).toEqual([]);
  });

  it('an effect of an option on a removed element is an error', () => {
    const { pack, choice } = packWith([[{ verb: 'gives', target: { kind: 'landmark', id: 'gone' }, quantity: '', certainty: 'always' }]]);
    expect(runChecks(pack)).toContainEqual(expect.objectContaining({ level: 'error', blockId: choice.id, message: 'Un effet vise un élément supprimé des données du pack.' }));
  });

  it('proposes the keywords of an option on that option, not on the step', () => {
    const base = packWith([[], []]);
    const pack = updateParams(base.pack, base.choice.id, patchAt(base.choice.params, 'options.1.text', [...text('Coche '), { type: 'keyword', label: 'Ami', ref: { kind: 'landmark', id: 'lm' } }]));
    const choice = findBlock(pack, base.choice.id)!.block;
    const step = findBlock(pack, base.step.id)!.block;
    const proposed = (p: Pack, block: Block, option?: number) => compareEffects(p, block, option).toDeclare.map((m) => m.effect);
    expect(proposed(pack, step)).toEqual([]);
    expect(proposed(pack, choice, 1)).toMatchObject([{ verb: 'gives', target: { id: 'lm' } }]);
    // Declared on the step: covers the option too.
    const declared = setEffects(pack, step.id, [{ verb: 'gives', target: { kind: 'landmark', id: 'lm' }, quantity: '', certainty: 'possible' }]);
    expect(proposed(declared, choice, 1)).toEqual([]);
  });

  it('moves an effect of the step to an option, certain once it is picked', () => {
    const { pack, choice } = packWith([[], []], [fx('consumes', '3', 'possible')]);
    const next = moveEffectToOption(pack, choice.id, 1, 0);
    expect(next.sheets[0].faces[0].blocks[1].effects).toBeUndefined();
    expect(choiceIn(next, choice.id).params.options.map((o) => o.effects)).toEqual([undefined, [fx('consumes', '3')]]);
  });

  it('is saved with the pack, leaves no trace when emptied, and is not kept in the library', () => {
    const { pack, choice } = packWith([[fx('gives', '2')], []]);
    expect(choiceIn(parse(serialize(pack)).pack, choice.id).params.options[0].effects).toEqual([fx('gives', '2')]);
    expect('effects' in choiceIn(setOptionEffects(pack, choice.id, 0, []), choice.id).params.options[0]).toBe(false);
    expect(declaredEffects(detachBlock(choice, pack))).toEqual([]);
  });

  it('lists the approximate effects with the name of their option', () => {
    const { pack } = packWith([[], [{ ...fx('gives', '2'), approximate: true }]]);
    expect(listApproximations(pack).map((a) => a.what)).toEqual(['Option 2 : +2 Or']);
  });

  it('the simulation of a hub plays one option at a time, among those the player can pay for', () => {
    const pack = createPack('hub');
    const choice = createBlock('choice', { options: [[fx('consumes', '50')], [fx('gives', '4')]].map((effects) => ({ label: '', text: text('…'), effects })) });
    pack.sheets.find((s) => s.role === 'event')!.faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), children: [choice] } as Block];
    const or = simulateHub(pack, 200).series.find((s) => s.key === OR)!;
    expect(or.points[0]).toEqual({ low: 12, mid: 12, high: 12 });
  });
});

describe('the example packs', () => {
  const blocks = (pack: Pack): Block[] => {
    const out: Block[] = [];
    const go = (b: Block) => (out.push(b), b.children?.forEach(go));
    for (const s of [...pack.sheets, pack.folder]) s.faces.forEach((f) => f.blocks.forEach(go));
    return out;
  };
  const choices = (pack: Pack) => blocks(pack).filter((b): b is BlockOf<'choice'> => b.type === 'choice');

  it('Creuxval declares the 3 gold of the map and the 3 PV of the rest; the map keeps the gold on hover and leaves the PV out', () => {
    const pack = examplePack();
    expect(choices(pack)[0].params.options[1].effects![0]).toMatchObject({ verb: 'consumes', target: { id: OR }, quantity: '3', certainty: 'always' });
    const map = buildStepMap(pack);
    const rows = map.groups.flatMap((g) => g.rows);
    const first = map.columns.find((c) => c.number === 1)!.stepId;
    const gold = rows.find((r) => r.label === 'Or')!;
    expect(gold.cells.get(first)).toEqual({ kind: 'mark', mark: 'consumes' });
    expect(gold.notes!.get(first)).toBe('−3');
    expect(rows.some((r) => r.label === 'PV')).toBe(false);
  });

  it('the expeditions write their choices with a Choix, and each fight condition points to an enemy of the pack', () => {
    expect(choices(gueNoirPack())).toHaveLength(6);
    expect(choices(varletPack())).toHaveLength(2);
    for (const pack of [gueNoirPack(), varletPack()]) {
      const enemies = blocks(pack).filter((b) => b.type === 'enemy').map((b) => b.id);
      for (const e of blocks(pack).flatMap(declaredEffects)) if (e.condition && 'enemy' in e.condition) expect(enemies).toContain(e.condition.enemy);
    }
  });
});
