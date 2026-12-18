import { beforeEach, describe, expect, it } from 'vitest';
import * as actions from '../src/editor/actions';
import { getState, pack } from '../src/editor/store';
import { suggestItems } from '../src/editor/suggestions';
import { findBlock } from '../src/model/pack';
import { examplePack } from '../src/samples/creuxval/pack';

/** First day sheet's recto. */
function dayFace() {
  const sheet = pack().sheets.find((s) => s.role === 'day')!;
  return sheet.faces[0];
}

beforeEach(() => actions.loadPack(examplePack(), new Map()));

describe('drop from the palette', () => {
  it('places the block before or after the block under the pointer', () => {
    const face = dayFace();
    const step = face.blocks.findIndex((b) => b.type === 'step');
    const before = actions.dropTarget('step', face.id, [{ id: face.blocks[step].id, after: false }])!;
    expect(before.at).toEqual({ faceId: face.id, index: step });
    expect(before).toMatchObject({ blockId: face.blocks[step].id, where: 'before' });
    const after = actions.dropTarget('step', face.id, [{ id: face.blocks[step].id, after: true }])!;
    expect(after.at.index).toBe(step + 1);
    expect(actions.insertAt('step', after.at)).toBe(true);
    expect(dayFace().blocks[step + 1].type).toBe('step');
    expect(getState().selectedBlockId).toBe(dayFace().blocks[step + 1].id);
  });

  it('goes into a container that accepts the type, else around it', () => {
    const face = dayFace();
    const step = face.blocks.find((b) => b.type === 'step' && b.children?.length)!;
    const child = step.children![0];
    const chain = [{ id: child.id, after: false }, { id: step.id, after: true }];
    // Among the step's children, before the one under the pointer.
    const among = actions.dropTarget('paragraph', face.id, chain)!;
    expect(among.at).toEqual({ faceId: face.id, parentId: step.id, index: 0 });
    // Over the step itself (its title): last in the step.
    const into = actions.dropTarget('paragraph', face.id, [{ id: step.id, after: false }])!;
    expect(into.at).toEqual({ faceId: face.id, parentId: step.id, index: step.children!.length });
    // A step cannot go in a step: after it, on the face.
    const around = actions.dropTarget('step', face.id, chain)!;
    expect(around.at.parentId).toBeUndefined();
    expect(around.at.index).toBe(face.blocks.indexOf(step) + 1);
  });

  it('over empty space, appends before a trailing turn hint; refuses what the face forbids', () => {
    const face = dayFace();
    const end = actions.dropTarget('step', face.id, [])!;
    expect(face.blocks[face.blocks.length - 1].type).toBe('turnHint');
    expect(end.at.index).toBe(face.blocks.length - 1);
    expect(end).toMatchObject({ where: 'before' });
    expect(actions.dropTarget('techSheet', face.id, [])).toBeUndefined();
  });
});

describe('« / » menu', () => {
  it('offers the block components that can go after the edited block', () => {
    const face = dayFace();
    const step = face.blocks.find((b) => b.type === 'step' && b.children?.some((c) => c.type === 'paragraph'))!;
    const paragraph = step.children!.find((c) => c.type === 'paragraph')!;
    actions.selectBlock(paragraph.id);
    const items = suggestItems('/', 'paragraphe');
    const item = items.find((i) => i.action && i.detail === 'Composant · après ce bloc');
    expect(item).toBeDefined();
    item!.action!();
    const loc = findBlock(pack(), getState().selectedBlockId!)!;
    expect(loc.block.type).toBe('paragraph');
    expect(loc.parent?.id).toBe(step.id);
    expect(loc.index).toBe(step.children!.indexOf(paragraph) + 1);
    // On a container, it also offers to place inside it.
    actions.selectBlock(step.id);
    expect(suggestItems('/', 'paragraphe').some((i) => i.detail === 'Composant · dans ce bloc')).toBe(true);
  });
});
