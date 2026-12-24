import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/model/checks';
import { addSheet, createPack, sheetLabel } from '../src/model/pack';
import { checkFace, surfaceOf } from '../src/model/placement';
import { createSkeletonSheet, DAY_SKELETONS } from '../src/model/skeletons';
import type { Block, Pack } from '../src/model/types';

const types = (blocks: Block[]) => blocks.map((b) => b.type);

describe('day skeletons', () => {
  it('offers the five prototype days and the two empty sheets', () => {
    expect(DAY_SKELETONS.map((s) => s.label)).toEqual([
      'Jour simple',
      'Jour avec combat',
      'Grande journée',
      'Trois jours en double page',
      'Dernier jour',
      'Feuille simple vide',
      'Feuille double vide',
    ]);
  });

  for (const skeleton of DAY_SKELETONS) {
    it(`builds « ${skeleton.label} » within the placement rules`, () => {
      const pack = createPack();
      const sheet = createSkeletonSheet(pack, skeleton.id);
      expect(sheet.template).toBe(skeleton.template);
      expect(sheet.days).toHaveLength(skeleton.days);
      sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
    });
  }

  it('numbers the days after the last day sheet, headers and banners included', () => {
    let pack: Pack = createPack();
    pack = addSheet(pack, createSkeletonSheet(pack, 'longDay'));
    const sheet = createSkeletonSheet(pack, 'threeDays');
    const first = Math.max(...pack.sheets.filter((s) => s.role === 'day').flatMap((s) => s.days)) + 1;
    expect(sheet.days).toEqual([first, first + 1, first + 2]);
    const headers = sheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === 'dayHeader');
    expect(headers.map((b) => (b.params as { day: number }).day)).toEqual(sheet.days);
    const banners = sheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === 'endBanner');
    expect(banners.map((b) => (b.params as { title: string }).title)).toEqual(sheet.days.map((d) => `Fin du jour ${d}`));
    expect(sheetLabel(pack, sheet)).toContain(String(first));
  });

  it('follows the prototype layout of a simple day: choice on the recto, consequences and night on the verso', () => {
    const sheet = createSkeletonSheet(createPack(), 'simpleDay');
    expect(types(sheet.faces[0].blocks)).toEqual(['dayHeader', 'pageTitle', 'step', 'turnHint']);
    expect(types(sheet.faces[0].blocks[2].children ?? [])).toEqual(['paragraph', 'choice']);
    expect(types(sheet.faces[1].blocks)).toEqual(['consequences', 'endBanner', 'nightList']);
  });

  it('ends the last day with « Fin du pack » and no night', () => {
    const sheet = createSkeletonSheet(createPack(), 'lastDay');
    const verso = sheet.faces[1].blocks;
    expect(verso.at(-1)?.type).toBe('endBanner');
    expect((verso.at(-1)?.params as { title: string }).title).toBe('Fin du pack');
    expect(types(verso)).not.toContain('nightList');
  });

  it('adds no error to the pack checks', () => {
    const base = createPack();
    let pack = base;
    for (const s of DAY_SKELETONS.filter((s) => !s.id.startsWith('empty'))) pack = addSheet(pack, createSkeletonSheet(pack, s.id));
    // Day 1 of the new pack is still empty: only that sheet has an error.
    expect(runChecks(pack).filter((c) => c.level === 'error' && c.sheetId !== base.sheets[0].id)).toEqual([]);
  });
});

describe('day skeletons and defeat encarts', () => {
  it("puts the pack's first defeat symbol in the headers", () => {
    const pack = createPack();
    pack.data.defeats = [{ id: 'd1', symbol: '◆', title: 'Dans le nid', text: [] }];
    const sheet = createSkeletonSheet(pack, 'combatDay');
    expect((sheet.faces[0].blocks[0].params as { defeatSymbol: string }).defeatSymbol).toBe('◆');
  });
});
