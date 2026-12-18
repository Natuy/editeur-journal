import { describe, expect, it } from 'vitest';
import {
  addSheet, createBlock, createPack, createSheet, duplicateBlock, findBlock, folio, formatDays, insertBlock,
  moveBlock, moveSheet, parseDays, removeBlock, stepNumbers, technicalSheet, updateParams,
} from '../src/model/pack';
import { checkFace } from '../src/model/placement';
import { commit, initHistory, redo, undo } from '../src/model/history';
import { normalize, rich, keyword, toPlain } from '../src/model/richtext';
import { parse, PackFileError, serialize, usedImages } from '../src/model/file';
import type { Pack } from '../src/model/types';

function packWithSteps(): Pack {
  let pack = createPack();
  pack = addSheet(pack, createSheet('single', 'day', [2]));
  const [a, b] = pack.sheets;
  pack = insertBlock(pack, createBlock('step', { title: 'A' }), { faceId: a.faces[0].id, index: 0 });
  pack = insertBlock(pack, createBlock('step', { title: 'B' }), { faceId: a.faces[3].id, index: 0 });
  pack = insertBlock(pack, createBlock('step', { title: 'C' }), { faceId: b.faces[0].id, index: 0 });
  return pack;
}

const titles = (pack: Pack) =>
  [...stepNumbers(pack)].map(([id, n]) => `${n}:${(findBlock(pack, id)!.block.params as { title: string }).title}`);

describe('pack structure', () => {
  it('creates faces from the template', () => {
    expect(createSheet('single').faces).toHaveLength(2);
    expect(createSheet('double').faces).toHaveLength(4);
  });

  it('generates folios', () => {
    const single = createSheet('single');
    const double = createSheet('double');
    expect([folio(single, 0), folio(single, 1)]).toEqual(['Recto', 'Verso']);
    expect([0, 1, 2, 3].map((i) => folio(double, i))).toEqual(['Face 1', 'Face 2', 'Face 3', 'Face 4']);
  });

  it('numbers steps continuously over the pack, and renumbers on reorder', () => {
    let pack = packWithSteps();
    expect(titles(pack)).toEqual(['0:A', '1:B', '2:C']);
    pack = { ...pack, firstStepNumber: 1 };
    expect(titles(pack)).toEqual(['1:A', '2:B', '3:C']);
    pack = moveSheet(pack, pack.sheets[1].id, 0);
    expect(titles(pack)).toEqual(['1:C', '2:A', '3:B']);
  });

  it('inserts, moves, duplicates and removes blocks without touching the input', () => {
    const pack = packWithSteps();
    const faceId = pack.sheets[0].faces[0].id;
    const stepId = pack.sheets[0].faces[0].blocks[0].id;
    const p1 = insertBlock(pack, createBlock('paragraph'), { faceId, parentId: stepId, index: 0 });
    expect(pack.sheets[0].faces[0].blocks[0].children).toHaveLength(0);
    expect(p1.sheets[0].faces[0].blocks[0].children).toHaveLength(1);

    const p2 = insertBlock(p1, createBlock('pageTitle'), { faceId, index: 0 });
    const moved = moveBlock(p2, stepId, -1);
    expect(moved.sheets[0].faces[0].blocks.map((b) => b.type)).toEqual(['step', 'pageTitle']);

    const { pack: p3, id } = duplicateBlock(moved, stepId);
    const copy = findBlock(p3, id!)!;
    expect(copy.index).toBe(1);
    expect(copy.block.children![0].id).not.toBe(findBlock(p3, stepId)!.block.children![0].id);
    expect(titles(p3).length).toBe(4);

    expect(findBlock(removeBlock(p3, stepId), stepId)).toBeUndefined();
  });

  it('updates parameters', () => {
    const pack = packWithSteps();
    const id = pack.sheets[0].faces[0].blocks[0].id;
    expect((findBlock(updateParams(pack, id, { title: 'Z' }), id)!.block.params as { title: string }).title).toBe('Z');
  });

  it('parses and formats days', () => {
    expect(parseDays('2-4')).toEqual([2, 3, 4]);
    expect(parseDays('2–4, 6')).toEqual([2, 3, 4, 6]);
    expect(formatDays([1])).toBe('Jour 1');
    expect(formatDays([2, 3, 4])).toBe('Jours 2–4');
    expect(technicalSheet(packWithSteps())).toEqual({ days: 2, sheets: 2 });
  });
});

describe('placement', () => {
  it('flags a night list without an end banner and a turn hint that is not last', () => {
    const face = { id: 'f', blocks: [createBlock('turnHint'), createBlock('nightList')] };
    const messages = checkFace(face, 'dayFace').map((i) => i.message);
    expect(messages).toHaveLength(2);
    const ok = { id: 'f', blocks: [createBlock('endBanner'), createBlock('nightList'), createBlock('turnHint')] };
    expect(checkFace(ok, 'dayFace')).toEqual([]);
  });

  it('flags a child the container does not accept', () => {
    const step = createBlock('step');
    step.children = [createBlock('pageTitle')];
    expect(checkFace({ id: 'f', blocks: [step] }, 'dayFace')).toHaveLength(1);
  });
});

describe('history', () => {
  it('undoes and redoes, merging quick edits of the same field', () => {
    let h = initHistory(0);
    h = commit(h, 1, 'a', 0);
    h = commit(h, 2, 'a', 500);
    h = commit(h, 3, 'b', 600);
    expect(h.past).toEqual([0, 2]);
    h = undo(h);
    expect(h.present).toBe(2);
    h = undo(h);
    expect(h.present).toBe(0);
    h = redo(h);
    expect(h.present).toBe(2);
    expect(commit(h, 9).future).toEqual([]);
  });
});

describe('rich text', () => {
  it('normalizes runs and reads as plain text', () => {
    const rt = rich('Coche ', keyword('Ami'), '.');
    expect(toPlain(rt)).toBe('Coche Ami.');
    expect(normalize([{ type: 'text', text: 'a' }, { type: 'text', text: '' }, { type: 'text', text: 'b' }])).toEqual([
      { type: 'text', text: 'ab' },
    ]);
  });
});

describe('pack file', () => {
  it('round-trips and lists images', () => {
    let pack = packWithSteps();
    pack = insertBlock(pack, createBlock('illustration', { image: 'images/a.svg' }), {
      faceId: pack.sheets[0].faces[0].id,
      index: 0,
    });
    const back = parse(serialize(pack)).pack;
    expect(back).toEqual(pack);
    expect(usedImages(back)).toEqual(['images/a.svg']);
  });

  it('rejects what is not a pack', () => {
    expect(() => parse('{')).toThrow(PackFileError);
    expect(() => parse('{"kind":"x"}')).toThrow("Ce fichier n'est pas un pack.");
  });
});
