/** When a fight takes place, and the declared fight that follows the text of its block. */
import { describe, expect, it } from 'vitest';
import * as actions from '../src/editor/actions';
import { pack as current } from '../src/editor/store';
import { combatFollowsText, enemiesAfter, optionsBefore, resourceCurve } from '../src/model/balance';
import { parse, serialize } from '../src/model/file';
import { createBlock, createPack, findBlock, setOptionFight, updateParams } from '../src/model/pack';
import { rich, testTag, text } from '../src/model/richtext';
import { simulateHub } from '../src/model/simulation';
import type { Block, BlockOf, Effect, Pack } from '../src/model/types';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { varletPack } from '../src/samples/campaign/varlet';

const FORCE: Effect = { verb: 'gives', target: { kind: 'resource', id: 'game:or' }, quantity: '5', certainty: 'possible' };

/** A hub whose day 1 holds a Choix of two options, then a fight that is always lost or always won. */
function hub(hp: number): { pack: Pack; choice: BlockOf<'choice'>; enemy: BlockOf<'enemy'> } {
  const pack = createPack('hub');
  const choice = createBlock('choice', { options: [{ label: 'Fuir', text: text('Tu fuis.') }, { label: 'Combattre', text: text('Tu te bats.') }] }) as BlockOf<'choice'>;
  const enemy = createBlock('enemy', {
    hp,
    intents: [{ range: '1–6', text: text('Tu perds 5 PV.'), effect: { damage: 5, heal: 0, nextAttack: 0 } }],
    combat: { stat: 'game:force', threshold: hp > 20 ? 20 : 2, damage: 20, variant: null, preparation: null },
  }) as BlockOf<'enemy'>;
  pack.sheets.find((s) => s.role === 'event')!.faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), children: [choice] } as Block, enemy];
  return { pack, choice, enemy };
}
const mean = (pack: Pack, key: string) => simulateHub(pack, 400).series.find((s) => s.key === key)?.points[0];

describe('when a fight takes place', () => {
  it('a fight no option names is always fought; named, only through its option', () => {
    const { pack, choice, enemy } = hub(60);
    expect(mean(pack, 'sim:defeats')).toEqual({ low: 1, mid: 1, high: 1 });
    const linked = setOptionFight(pack, choice.id, 1, enemy.id, { enemy: enemy.id });
    expect(mean(linked, 'sim:defeats')).toMatchObject({ low: 0, high: 1 });
    expect(mean(updateParams(pack, enemy.id, { avoidable: true }), 'sim:defeats')).toMatchObject({ low: 0, high: 1 });
  });

  it('« Si victoire » follows the fight played, not a coin', () => {
    const { pack, choice, enemy } = hub(5);
    const linked = setOptionFight(pack, choice.id, 1, enemy.id, { enemy: enemy.id });
    const options = structuredClone((findBlock(linked, choice.id)!.block as BlockOf<'choice'>).params.options);
    options[0].fights = [{ enemy: enemy.id }];
    options[0].effects = options[1].effects = [{ ...FORCE, condition: { kind: 'combatWin', enemy: enemy.id } }];
    expect(mean(updateParams(linked, choice.id, { options }), 'game:or')).toEqual({ low: 13, mid: 13, high: 13 });
    options[0].effects = options[1].effects = [{ ...FORCE, condition: { kind: 'combatLoss', enemy: enemy.id } }];
    expect(mean(updateParams(linked, choice.id, { options }), 'game:or')).toEqual({ low: 8, mid: 8, high: 8 });
  });

  it('the resource curve counts the fight in its option', () => {
    const { pack, choice, enemy } = hub(60);
    const hurt = structuredClone(choice.params.options);
    hurt[0].effects = [{ verb: 'consumes', target: { kind: 'resource', id: 'game:pv' }, quantity: '3', certainty: 'always' }];
    const step = pack.sheets.find((s) => s.role === 'event')!.faces[0].blocks[0];
    step.effects = [{ verb: 'gives', target: { kind: 'resource', id: 'game:pv' }, quantity: '5', certainty: 'always' }];
    const low = (p: Pack) => resourceCurve(p).resources.find((r) => r.id === 'game:pv')!.ranges[0].low;
    // 10 + 5, minus the 3 of the first option and the 10 of the fight; or the worst of the two.
    expect(low(updateParams(pack, choice.id, { options: hurt }))).toBe(2);
    expect(low(setOptionFight(updateParams(pack, choice.id, { options: hurt }), choice.id, 1, enemy.id, { enemy: enemy.id }))).toBe(5);
  });

  it('is saved, and taken back', () => {
    const { pack, choice, enemy } = hub(5);
    const link = { enemy: enemy.id, condition: { kind: 'testFailure' as const, stat: 'game:esprit', nd: 9 } };
    const saved = parse(serialize(setOptionFight(pack, choice.id, 0, enemy.id, link))).pack;
    expect((findBlock(saved, choice.id)!.block as BlockOf<'choice'>).params.options[0].fights).toEqual([link]);
    const back = setOptionFight(saved, choice.id, 0, enemy.id, undefined);
    expect('fights' in (findBlock(back, choice.id)!.block as BlockOf<'choice'>).params.options[0]).toBe(false);
    expect(optionsBefore(pack, enemy.id).map((o) => o.index)).toEqual([0, 1]);
    expect(enemiesAfter(pack, choice.id).map((e) => e.id)).toEqual([enemy.id]);
  });

  it('the example expeditions say which options lead to their fights', () => {
    const links = (pack: Pack) => {
      const out: string[] = [];
      const visit = (b: Block) => {
        if (b.type === 'choice')
          b.params.options.forEach((o, i) =>
            o.fights?.forEach((f) => out.push(`${i + 1} → ${(findBlock(pack, f.enemy)!.block as BlockOf<'enemy'>).params.name}${f.condition ? ` si échec ${f.condition.stat} ${f.condition.nd}` : ''}`)),
          );
        b.children?.forEach(visit);
      };
      pack.sheets.forEach((s) => s.faces.forEach((f) => f.blocks.forEach(visit)));
      return out;
    };
    expect(links(gueNoirPack())).toEqual(['2 → Sentinelle', '2 → Bandits', '1 → La Pie si échec Esprit 9', '2 → La Pie']);
    expect(links(varletPack())).toEqual(['1 → Deux Salés si échec Esprit 9', '2 → Deux Salés']);
  });
});

describe('the fight follows its text', () => {
  const open = () => {
    const pack = createPack();
    const enemy = createBlock('enemy');
    pack.sheets[0].faces[0].blocks = [enemy];
    actions.loadPack(pack, new Map());
    return { id: enemy.id, params: () => (findBlock(current(), enemy.id)!.block as BlockOf<'enemy'>).params };
  };

  it('attack and intentions are read again as they are typed, in the same undo step', () => {
    const { id, params } = open();
    actions.updateBlock(id, { attack: text('2d6 + Agilité ≥ 9 inflige ') }, 'attack');
    expect(params().combat).toMatchObject({ stat: 'game:force', threshold: 7 });
    actions.updateBlock(id, { attack: text('2d6 + Agilité ≥ 9 inflige 3 dégâts.') }, 'attack');
    expect(params().combat).toMatchObject({ stat: 'game:agilite', threshold: 9, damage: 3 });
    actions.undo();
    expect(params().combat).toMatchObject({ stat: 'game:force', threshold: 7, damage: 2 });
    const intents = params().intents.map((r, i) => (i === 1 ? { ...r, text: text('Tu perds 4 PV.') } : r));
    actions.updateBlock(id, { intents }, 'intents');
    expect(params().intents[1].effect).toMatchObject({ damage: 4 });
    expect(params().intents[2].effect).toMatchObject({ damage: 3 });
  });

  it('a value set by hand is kept', () => {
    const { id, params } = open();
    actions.updateBlock(id, { combat: { ...params().combat!, damage: 5 } }, 'combat.damage');
    expect(combatFollowsText(findBlock(current(), id)!.block as BlockOf<'enemy'>, current().data)).toBe(false);
    actions.updateBlock(id, { attack: rich('2d6 + Force ≥ 8 inflige 2 dégâts. ', testTag('Force', 8)) }, 'attack');
    expect(params().combat).toMatchObject({ threshold: 7, damage: 5 });
  });
});
