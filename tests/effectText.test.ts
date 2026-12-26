/** The text and the declared effects, each proposed from the other. */
import { describe, expect, it } from 'vitest';
import * as actions from '../src/editor/actions';
import { pack as current } from '../src/editor/store';
import { effectSummary } from '../src/model/balance';
import { compareEffects, correctQuantity, differenceKey, readTexts, writeEffects } from '../src/model/effectText';
import { createBlock, createPack, findBlock } from '../src/model/pack';
import { keyword, rich, testTag, toPlain } from '../src/model/richtext';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';
import { examplePack } from '../src/samples/creuxval/pack';
import type { Block, BlockOf, Effect, Pack, RichText } from '../src/model/types';

const AMI = keyword('Ami', { kind: 'landmark', id: 'ami' });
const CARTE = keyword('Carte', { kind: 'landmark', id: 'carte' });
const FORCE = testTag('Force', 8);

function packWith(children: Block[], effects: Effect[] = [], after: Block[] = []): { pack: Pack; step: Block } {
  const pack = createPack('linear');
  pack.data.landmarks = [
    { id: 'ami', name: 'Ami', reminder: '', removable: false },
    { id: 'carte', name: 'Carte', reminder: '', removable: false },
  ];
  pack.data.resources = [{ ...pack.data.resources[0], id: 'poudre', name: 'Poudre noire', start: 0 }];
  pack.data.tracks = [{ id: 'eveil', name: "Éveil de l'aïeul", boxes: 3, countdown: false }];
  const step = { ...createBlock('step', { title: 'x' }), children, ...(effects.length ? { effects } : {}) } as Block;
  pack.sheets[0].faces[0].blocks = [createBlock('dayHeader', { day: 1 }), step, ...after, createBlock('endBanner')];
  return { pack, step };
}
const para = (...parts: Parameters<typeof rich>) => createBlock('paragraph', { text: rich(...parts) });
const choice = (...texts: RichText[]) => createBlock('choice', { options: texts.map((text) => ({ label: '', text })) }) as BlockOf<'choice'>;
const fx = (verb: Effect['verb'], id: string, quantity: string, more: Partial<Effect> = {}): Effect => ({ verb, target: { kind: id.startsWith('game:') ? 'resource' : 'landmark', id }, quantity, certainty: 'always', ...more });

/** « +3 Or », then « ! » when it always happens. */
const read = (...parts: Parameters<typeof rich>) => {
  const { pack, step } = packWith([para(...parts)]);
  return readTexts(pack, step).map((m) => effectSummary(pack, m.effect) + (m.effect.certainty === 'always' ? ' !' : ''));
};
const optionText = (pack: Pack, id: string, i = 0) => toPlain((findBlock(pack, id)!.block as BlockOf<'choice'>).params.options[i].text);

describe('reading the effects in the text', () => {
  it('reads amounts, keywords and the condition they depend on', () => {
    const { pack } = packWith([]);
    const c = choice(rich('Aide-le : +1 fatigue et ', FORCE, '. Si tu réussis, coche ', AMI, ' et ', CARTE, '. Si tu échoues, perds 1 PV ; il te vend la carte pour 3 or.'), rich('Achète-lui la carte : 3 or. Coche ', CARTE, '.'));
    pack.sheets[0].faces[0].blocks[1].children = [c];
    expect(readTexts(pack, c, 0).map((m) => effectSummary(pack, m.effect))).toEqual([
      '+1 Fatigue',
      '+ Ami · Si réussite : Force ND 8',
      '+ Carte · Si réussite : Force ND 8',
      '−1 PV · Si échec : Force ND 8',
      '−3 Or · Si échec : Force ND 8',
    ]);
    expect(readTexts(pack, c, 1).map((m) => [m.effect.verb, m.effect.quantity, m.effect.certainty])).toEqual([['consumes', '3', 'always'], ['gives', '', 'always']]);
  });

  it('keeps « Réussite : » until « Échec : », and « si tu réussis » until the end of the sentence', () => {
    expect(read(FORCE, '. Réussite : il te suit. Gagne 2 or. Échec : 1 case, +2 fatigue.')).toEqual(['+2 Or · Si réussite : Force ND 8', '+2 Fatigue · Si échec : Force ND 8']);
    expect(read(FORCE, '. Si tu réussis, gagne 2 or. Barre 1 charge de torche.')).toEqual(['+2 Or · Si réussite : Force ND 8', '−1 Charges de la torche !']);
  });

  it('reads the names of the pack, numbers in words, tracks and coordinated amounts', () => {
    expect(read('Gagne deux poudres noires et 3 or. Coche 1 case d’Éveil.')).toEqual(['+2 Poudre noire !', '+3 Or !', "+1 Éveil de l'aïeul !"]);
    expect(read('Récupère 3 PV et retire 3 de fatigue.')).toEqual(['+3 PV !', '−3 Fatigue !']);
  });

  it('an effect under a « si » is only possible', () => {
    expect(read('Si tu as ', AMI, ', gagne 1 ration.')).toEqual(['si Ami', '+1 Rations']);
  });

  it('leaves alone what is not an effect on the player', () => {
    for (const t of ['Il réclame 40 or de rançon.', 'Tout coûte 1 or de moins.', 'Tu ne perds pas 2 PV.', 'La poudre leur fait perdre 3 PV.', '« Perds 2 PV et tais-toi. »', 'PV max 12.', 'Tu as 8 or et 2 rations.'])
      expect(read(t), t).toEqual([]);
  });
});

describe('comparing', () => {
  it('proposes what is not declared, once', () => {
    const { pack, step } = packWith([para('Gagne 3 or. Perds 1 PV.')], [fx('gives', 'game:or', '3')]);
    const found = compareEffects(pack, step);
    expect(found.toDeclare.map((m) => effectSummary(pack, m.effect))).toEqual(['−1 PV']);
    expect([found.differing, found.toWrite]).toEqual([[], []]);
  });

  it('signals another quantity, and corrects it in the text', () => {
    const { pack, step } = packWith([para('Il fait nuit. ', FORCE, ' Gagne 3 or et file.')], [fx('gives', 'game:or', '5')]);
    const { differing, toDeclare } = compareEffects(pack, step);
    expect(toDeclare).toEqual([]);
    expect(differing).toHaveLength(1);
    const next = correctQuantity(pack, differing[0].mention.at!, '5');
    const fixed = findBlock(next, step.id)!.block;
    expect(toPlain((fixed.children![0] as BlockOf<'paragraph'>).params.text)).toBe('Il fait nuit. Test Force ND 8 Gagne 5 or et file.');
    expect(compareEffects(next, fixed).differing).toEqual([]);
  });

  it('does not count twice what an encart tells of the step it goes with', () => {
    const encart = { ...createBlock('consequences', { title: 'Le soir' }), children: [para('Gagne 1 ration.')] } as Block;
    const { pack, step } = packWith([para('Il fait nuit.')], [fx('gives', 'game:rations', '1')]);
    pack.sheets[0].faces[0].blocks.splice(1, 0, encart);
    expect(compareEffects(pack, encart).toDeclare).toEqual([]);
    // Told by the encart: not missing from the step.
    expect(compareEffects(pack, step).toWrite).toEqual([]);
    // Another quantity is another gain.
    step.effects![0].quantity = '2';
    expect(compareEffects(pack, step).toWrite).toEqual([0]);
  });
});

describe('writing the effects in the text', () => {
  const success: Effect['condition'] = { kind: 'testSuccess', stat: 'game:force', nd: 8 };

  it('writes one sentence per condition, which reads back as the same effects', () => {
    const base = choice(rich('Pousse la porte : ', FORCE));
    const effects = [fx('gives', 'ami', '', { certainty: 'possible', condition: success }), fx('gives', 'game:or', '3', { certainty: 'possible', condition: success }), fx('gives', 'game:fatigue', '1'), fx('consumes', 'game:pv', '2')];
    const { pack } = packWith([base]);
    const c = base as BlockOf<'choice'>;
    c.params.options[0].effects = effects;
    expect(compareEffects(pack, c, 0).toWrite).toEqual([0, 1, 2, 3]);
    const next = writeEffects(pack, c.id, 0, effects);
    expect(optionText(next, c.id)).toBe('Pousse la porte : Test Force ND 8. Si tu réussis, coche Ami et gagne 3 or. +1 fatigue et perds 2 PV.');
    const after = compareEffects(next, findBlock(next, c.id)!.block, 0);
    expect(after).toEqual({ toDeclare: [], differing: [], toWrite: [], dismissed: 0 });
    // Without the declarations, the sentence gives them back.
    expect(readTexts(next, findBlock(next, c.id)!.block, 0).map((m) => m.effect)).toEqual(effects);
  });

  it('writes after the test it depends on, else in the last paragraph, else in a new one', () => {
    const { pack, step } = packWith([para('Force la porte. ', FORCE, '.'), para('Il fait nuit.')]);
    const next = writeEffects(pack, step.id, undefined, [fx('gives', 'game:or', '3', { condition: success }), fx('consumes', 'game:charges', '1')]);
    const texts = findBlock(next, step.id)!.block.children!.map((b) => toPlain((b as BlockOf<'paragraph'>).params.text));
    expect(texts).toEqual(['Force la porte. Test Force ND 8. Si tu réussis, gagne 3 or.', 'Il fait nuit. Barre 1 charge de torche.']);
    const empty = packWith([]);
    expect(findBlock(writeEffects(empty.pack, empty.step.id, undefined, [fx('gives', 'game:or', '3')]), empty.step.id)!.block.children).toHaveLength(1);
  });

  it('does not offer to write what has no quantity or is required', () => {
    const { pack, step } = packWith([para('Rien.')], [fx('gives', 'game:or', ''), fx('requires', 'ami', '')]);
    expect(compareEffects(pack, step).toWrite).toEqual([]);
  });

  it('each click is one undo step', () => {
    const { pack, step } = packWith([para('Gagne 3 or.')]);
    actions.loadPack(pack, new Map());
    actions.declareEffects(step.id, undefined, compareEffects(pack, step).toDeclare.map((m) => m.effect));
    actions.writeEffectsInText(step.id, undefined, [fx('consumes', 'game:pv', '2')]);
    expect(findBlock(current(), step.id)!.block.effects).toHaveLength(1);
    actions.undo();
    actions.undo();
    expect(current().sheets).toEqual(pack.sheets);
  });
});

describe('the example packs', () => {
  it('declare what their texts say', () => {
    const found: string[] = [];
    for (const pack of [examplePack(), salicornePack(), gueNoirPack(), varletPack()]) {
      const visit = (b: Block): void => {
        const compare = (option?: number) => {
          const { toDeclare, differing } = compareEffects(pack, b, option);
          for (const m of [...toDeclare, ...differing.map((d) => d.mention)]) found.push(`${(b.params as { title?: string }).title ?? b.type} : ${effectSummary(pack, m.effect)}`);
        };
        if (b.type === 'step' || b.type === 'consequences') compare();
        if (b.type === 'choice') b.params.options.forEach((_, i) => compare(i));
        b.children?.forEach(visit);
      };
      for (const sheet of pack.sheets) for (const f of sheet.faces) f.blocks.forEach(visit);
    }
    // What would count twice is set aside in the packs: the fatigue told by Bertille (counted on days 2 to 4),
    // the 2 PV without the test at the boyau (its failure costs 3), Pompe réparée told again in the
    // Récompenses, the 15 or of Dame Ysolde (counted in the rewards of the Varlet expedition).
    expect(found).toEqual([]);
  });

  it('a proposal set aside comes back when the text changes, or when asked', () => {
    const pack = createPack();
    const text = createBlock('paragraph', { text: rich('Perds 2 PV.') });
    const step = { ...createBlock('step', { title: 'Essai' }), children: [text] } as Block;
    pack.sheets[0].faces[0].blocks = [step];
    actions.loadPack(pack, new Map());
    const compared = () => compareEffects(current(), findBlock(current(), step.id)!.block);
    const [mention] = compared().toDeclare;
    actions.dismissDifference(step.id, undefined, differenceKey('declare', mention.effect));
    expect(compared()).toMatchObject({ toDeclare: [], dismissed: 1 });
    actions.updateBlock(text.id, { text: rich('Perds 3 PV.') }, 'text');
    expect(compared().toDeclare).toHaveLength(1);
    actions.undo();
    actions.dismissDifference(step.id, undefined);
    expect(compared()).toMatchObject({ dismissed: 0 });
    expect(compared().toDeclare).toHaveLength(1);
  });
});
