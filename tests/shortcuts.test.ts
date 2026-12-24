import { beforeEach, describe, expect, it } from 'vitest';
import * as actions from '../src/editor/actions';
import { blockCommand } from '../src/editor/shortcuts';
import { getState, pack } from '../src/editor/store';
import { runChecks } from '../src/model/checks';
import { addEvent, addSheet, createBlock, createPack, createSheet, findBlock, insertBlock } from '../src/model/pack';
import { examplePack } from '../src/samples/creuxval/pack';

const dayFace = () => pack().sheets.find((s) => s.role === 'day')!.faces[0];
const keys = (key: string, mods = {}) => blockCommand({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });

beforeEach(() => actions.loadPack(examplePack(), new Map()));

describe('keyboard on the selected component', () => {
  it('maps the keys', () => {
    expect([keys('Delete'), keys('Backspace'), keys('ArrowUp'), keys('ArrowDown')]).toEqual(['remove', 'remove', 'previous', 'next']);
    expect([keys('ArrowUp', { altKey: true }), keys('ArrowDown', { altKey: true })]).toEqual(['moveUp', 'moveDown']);
    expect([keys('d', { ctrlKey: true }), keys('D', { metaKey: true })]).toEqual(['duplicate', 'duplicate']);
    expect([keys('d'), keys('Delete', { ctrlKey: true }), keys('ArrowUp', { shiftKey: true })]).toEqual([undefined, undefined, undefined]);
  });

  it('selects the neighbour in reading order, children included, and stops at the ends', () => {
    actions.showFace(pack().sheets.find((s) => s.role === 'day')!.id, 0);
    const blocks = dayFace().blocks;
    const step = blocks.find((b) => b.type === 'step' && b.children?.length)!;
    actions.selectBlock(step.id);
    actions.selectNeighbour(1);
    expect(getState().selectedBlockId).toBe(step.children![0].id);
    actions.selectNeighbour(-1);
    expect(getState().selectedBlockId).toBe(step.id);
    actions.selectBlock(blocks[0].id);
    actions.selectNeighbour(-1);
    expect(getState().selectedBlockId).toBe(blocks[0].id);
  });
});

describe('moving a block by dragging it', () => {
  it('moves it with its children, in one undo step', () => {
    const face = dayFace();
    const from = face.blocks.findIndex((b) => b.type === 'step');
    const step = face.blocks[from];
    const target = actions.dropTarget('step', face.id, [{ id: face.blocks[0].id, after: true }], step.id)!;
    expect(target.at).toEqual({ faceId: face.id, index: 1 });
    actions.moveBlockTo(step.id, target.at);
    expect(dayFace().blocks[1]).toEqual(step);
    expect(dayFace().blocks).toHaveLength(face.blocks.length);
    expect(getState().selectedBlockId).toBe(step.id);
    actions.undo();
    expect(dayFace().blocks).toEqual(face.blocks);
  });

  it('counts positions without the block, and does nothing in place or on itself', () => {
    const step = dayFace().blocks.find((b) => b.type === 'step' && (b.children?.length ?? 0) > 1)!;
    const [first, second] = step.children!;
    const down = actions.dropTarget(first.type, dayFace().id, [{ id: second.id, after: true }, { id: step.id, after: false }], first.id)!;
    expect(down.at).toEqual({ faceId: dayFace().id, parentId: step.id, index: 1 });
    expect(actions.dropTarget(first.type, dayFace().id, [{ id: first.id, after: true }, { id: step.id, after: false }], first.id)).toBeUndefined();
    const past = getState().history.past.length;
    actions.moveBlockTo(first.id, { faceId: dayFace().id, parentId: step.id, index: 0 });
    expect(getState().history.past).toHaveLength(past);
  });

  it('refuses a place that breaks a rule', () => {
    const day = pack().sheets.find((s) => s.role === 'day')!;
    const cover = pack().folder.faces[0];
    const step = day.faces[0].blocks.find((b) => b.type === 'step')!;
    expect(actions.dropTarget('step', cover.id, [], step.id)).toBeUndefined();
    expect(findBlock(pack(), step.id)!.face.id).toBe(day.faces[0].id);
  });
});

describe('empty sheets in the checks', () => {
  const found = (p: Parameters<typeof runChecks>[0]) => runChecks(p).map((i) => i.level);

  it('gives a pack not started yet one warning, whatever its type', () => {
    for (const type of ['linear', 'hub', 'expedition'] as const) expect(found(createPack(type))).toEqual(['warning']);
  });

  it('gives an empty day of a started pack one error, another empty sheet a warning', () => {
    let p = createPack();
    p = addSheet(p, createSheet('single', 'day', [2]));
    for (const type of ['dayHeader', 'endBanner'] as const) p = insertBlock(p, createBlock(type), { faceId: p.sheets[0].faces[0].id, index: 9 });
    expect(runChecks(p).filter((i) => i.sheetId === p.sheets[1].id)).toEqual([expect.objectContaining({ level: 'error', message: expect.stringContaining('vide') })]);
    const hub = addEvent(createPack('hub')).pack;
    const started = insertBlock(hub, createBlock('paragraph'), { faceId: hub.sheets[0].faces[0].id, index: 0 });
    expect(runChecks(started).filter((i) => i.message === 'La feuille est vide.').map((i) => i.level)).toEqual(['warning', 'warning']);
  });
});
