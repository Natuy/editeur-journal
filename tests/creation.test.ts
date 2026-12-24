/** The creation sheet is the game's: the same in every pack, saved apart from them. */
import { describe, expect, it } from 'vitest';
import * as actions from '../src/editor/actions';
import { moveCreationToGame, startGameSave } from '../src/editor/game';
import { pack as current } from '../src/editor/store';
import { runChecks } from '../src/model/checks';
import { parse, serialize } from '../src/model/file';
import { defaultGame, getGame, parseGame, serializeGame } from '../src/model/game';
import { createBlock, createPack, createSheet, creationToGame, SHEET_ROLES, stepNumbers } from '../src/model/pack';
import { refNumbers } from '../src/model/refs';
import { envBadge, rich, stepRef, toPlain } from '../src/model/richtext';
import type { Block, Pack } from '../src/model/types';
import { examplePack } from '../src/samples/creuxval/pack';

/** A pack written when each one had its own creation sheet. */
function oldPack(): Pack {
  const pack = createPack();
  pack.firstStepNumber = 0;
  pack.data.environments = [{ id: 'env', name: 'Obscur', icon: '◐', rule: '' }];
  const creation = createSheet('single', 'creation');
  creation.faces[0].blocks = [
    { ...createBlock('step', { title: 'Mon trait' }), children: [createBlock('paragraph', { text: rich('Dans ', envBadge('env'), ', prudence.') })], effects: [{ verb: 'gives', target: { kind: 'resource', id: 'game:or' }, quantity: '1', certainty: 'possible' }] } as Block,
  ];
  pack.sheets[0].faces[0].blocks = [createBlock('step', { title: 'Jour 1' })];
  pack.sheets.unshift(creation);
  return pack;
}

describe('creation sheet', () => {
  it('no type of pack offers one', () => {
    expect(Object.values(SHEET_ROLES).flat()).not.toContain('creation');
  });

  it('is left out of the pack file, and kept in the game file; a game file from before gets the default one', () => {
    expect(serialize(examplePack())).not.toContain('Choisis ton trait');
    const game = defaultGame();
    game.creationSheet.faces[0].blocks = [createBlock('pageTitle', { text: 'Ma création' })];
    expect(parseGame(serializeGame(game)).creationSheet).toEqual(game.creationSheet);
    const { creationSheet: _none, ...before } = game;
    const old = parseGame(JSON.stringify({ kind: 'editeur-journal/game', version: 1, game: before }));
    expect(JSON.stringify(old.creationSheet)).toContain('Choisis ton trait');
  });

  it('is numbered apart: no text of a pack sends to its §0', () => {
    const pack = examplePack();
    const step = pack.creationSheet.faces[0].blocks.find((b) => b.type === 'step')!;
    expect(refNumbers(pack).get(step.id)).toBe(0);
    expect(stepNumbers(pack).has(step.id)).toBe(false);
  });

  it('a pack that still holds one is warned, and can give it to the game without renumbering its steps', () => {
    const pack = oldPack();
    const day1 = pack.sheets[1].faces[0].blocks[0].id;
    pack.sheets[1].faces[0].blocks.push(createBlock('paragraph', { text: [stepRef(day1)] }));
    expect(runChecks(pack).some((i) => i.message.includes('commune à tous les packs'))).toBe(true);
    expect(stepNumbers(pack).get(day1)).toBe(1);
    const next = creationToGame(pack, pack.sheets[0].id);
    expect(next.sheets).toHaveLength(1);
    expect(stepNumbers(next).get(day1)).toBe(1);
    const [step] = next.creationSheet.faces[0].blocks;
    expect(step.effects).toBeUndefined();
    expect(toPlain((step.children![0].params as { text: Parameters<typeof toPlain>[0] }).text)).toBe('Dans Obscur, prudence.');
    expect(runChecks(next).some((i) => i.message.includes('commune à tous les packs'))).toBe(false);
  });

  it('once moved, the next packs opened show it; it can be undone', () => {
    actions.loadPack(oldPack(), new Map());
    startGameSave();
    moveCreationToGame(current().sheets[0].id);
    expect(JSON.stringify(getGame().creationSheet)).toContain('Mon trait');
    expect(JSON.stringify(parse(serialize(createPack())).pack.creationSheet)).toContain('Mon trait');
    actions.undo();
    expect(current().sheets).toHaveLength(2);
    expect(JSON.stringify(getGame().creationSheet)).not.toContain('Mon trait');
  });
});
