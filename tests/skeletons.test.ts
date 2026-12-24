import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/model/checks';
import { compareEffects } from '../src/model/effectText';
import { createPack, sheetLabel } from '../src/model/pack';
import { checkFace, surfaceOf } from '../src/model/placement';
import { addEventSkeleton, addReturnSkeleton, addSkeletonSheet, DAY_SKELETONS } from '../src/model/skeletons';
import { sheetChoices } from '../src/model/sheetChoices';
import type { Block, BlockOf, Pack } from '../src/model/types';

const types = (blocks: Block[]) => blocks.map((b) => b.type);

describe('day skeletons', () => {
  it('offers the five prototype days, four days without a fight and the two empty sheets', () => {
    expect(DAY_SKELETONS.map((s) => s.label)).toEqual([
      'Jour simple',
      'Jour avec combat',
      'Grande journée',
      'Trois jours en double page',
      'Dernier jour',
      'Enquête',
      'Indices distincts',
      'Dialogue',
      'Voyage',
      'Énigme',
      'Feuille simple vide',
      'Feuille double vide',
    ]);
  });

  for (const skeleton of DAY_SKELETONS) {
    it(`builds « ${skeleton.label} » within the placement rules`, () => {
      const pack = createPack();
      const { sheet } = addSkeletonSheet(pack, skeleton.id);
      expect(sheet.template).toBe(skeleton.template);
      expect(sheet.days).toHaveLength(skeleton.days);
      sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
    });
  }

  it('numbers the days after the last day sheet, headers and banners included', () => {
    let pack: Pack = createPack();
    pack = addSkeletonSheet(pack, 'longDay').pack;
    const { sheet } = addSkeletonSheet(pack, 'threeDays');
    const first = Math.max(...pack.sheets.filter((s) => s.role === 'day').flatMap((s) => s.days)) + 1;
    expect(sheet.days).toEqual([first, first + 1, first + 2]);
    const headers = sheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === 'dayHeader');
    expect(headers.map((b) => (b.params as { day: number }).day)).toEqual(sheet.days);
    const banners = sheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === 'endBanner');
    expect(banners.map((b) => (b.params as { title: string }).title)).toEqual(sheet.days.map((d) => `Fin du jour ${d}`));
    expect(sheetLabel(pack, sheet)).toContain(String(first));
  });

  it('follows the prototype layout of a simple day: choice on the recto, consequences and night on the verso', () => {
    const { sheet } = addSkeletonSheet(createPack(), 'simpleDay');
    expect(types(sheet.faces[0].blocks)).toEqual(['dayHeader', 'pageTitle', 'step', 'turnHint']);
    expect(types(sheet.faces[0].blocks[2].children ?? [])).toEqual(['paragraph', 'choice']);
    expect(types(sheet.faces[1].blocks)).toEqual(['consequences', 'endBanner', 'nightList']);
  });

  it('ends the last day with « Fin du pack » and no night', () => {
    const { sheet } = addSkeletonSheet(createPack(), 'lastDay');
    const verso = sheet.faces[1].blocks;
    expect(verso.at(-1)?.type).toBe('endBanner');
    expect((verso.at(-1)?.params as { title: string }).title).toBe('Fin du pack');
    expect(types(verso)).not.toContain('nightList');
  });

  it('adds no error to the pack checks', () => {
    const base = createPack();
    let pack = base;
    for (const s of DAY_SKELETONS.filter((s) => !s.id.startsWith('empty'))) pack = addSkeletonSheet(pack, s.id).pack;
    // Day 1 of the new pack is still empty: only that sheet has an error.
    expect(runChecks(pack).filter((c) => c.level === 'error' && c.sheetId !== base.sheets[0].id)).toEqual([]);
  });

  it('offers days without a fight that raise no message at all', () => {
    for (const s of DAY_SKELETONS.filter((s) => s.group === 'Jours sans combat')) {
      const { pack, sheet } = addSkeletonSheet({ ...createPack(), sheets: [] }, s.id);
      expect(sheet.faces.flatMap((f) => types(f.blocks))).not.toContain('enemy');
      expect(runChecks(pack)).toEqual([]);
      // The effects say what the texts say: nothing to declare, to write or to correct.
      const visit = (b: Block): void => {
        const options = b.type === 'choice' ? b.params.options.map((_, i) => i) : b.type === 'step' || b.type === 'consequences' ? [undefined] : [];
        for (const o of options) expect([s.id, compareEffects(pack, b, o)]).toEqual([s.id, { toDeclare: [], differing: [], toWrite: [], dismissed: 0 }]);
        b.children?.forEach(visit);
      };
      sheet.faces.forEach((f) => f.blocks.forEach(visit));
    }
  });

  it('gives each clue of the inquiry variant a landmark, with its box on the quest flap', () => {
    const first = addSkeletonSheet(createPack(), 'inquiryCluesDay').pack;
    const { pack } = addSkeletonSheet(first, 'inquiryCluesDay');
    expect(pack.data.landmarks.map((l) => l.name)).toEqual(['Premier indice', 'Deuxième indice', 'Troisième indice', 'Premier indice 2', 'Deuxième indice 2', 'Troisième indice 2']);
    const boxes = pack.questFlap.faces[0].blocks.filter((b): b is BlockOf<'checkbox'> => b.type === 'checkbox');
    expect(boxes.map((b) => b.params.ref?.id)).toEqual(pack.data.landmarks.map((l) => l.id));
    expect(checkFace(pack.questFlap.faces[0], surfaceOf(pack.questFlap, 0))).toEqual([]);
    expect(pack.data.tracks).toEqual([]);
  });

  it('declares the track an inquiry or a dialogue follows, under a free name', () => {
    let pack = createPack();
    pack = addSkeletonSheet(pack, 'dialogueDay').pack;
    const { pack: twice, sheet } = addSkeletonSheet(pack, 'dialogueDay');
    expect(twice.data.tracks.map((t) => t.name)).toEqual(['Confiance', 'Confiance 2']);
    const table = sheet.faces[1].blocks[0].children![0] as BlockOf<'tierTable'>;
    expect(table.params.value).toBe(twice.data.tracks[1].id);
    expect(JSON.stringify(sheet)).toContain('coche 1 case Confiance 2.');
  });
});

describe('day skeletons and defeat encarts', () => {
  it("puts the pack's first defeat symbol in the headers", () => {
    const pack = createPack();
    pack.data.defeats = [{ id: 'd1', symbol: '◆', title: 'Dans le nid', text: [] }];
    const { sheet } = addSkeletonSheet(pack, 'combatDay');
    expect((sheet.faces[0].blocks[0].params as { defeatSymbol: string }).defeatSymbol).toBe('◆');
  });
});

describe('sheets of a hub and of an expedition', () => {
  it('fills a new event: a choice, then what came of it the next morning', () => {
    const { pack, sheet } = addEventSkeleton(createPack('hub'));
    expect(pack.data.events.at(-1)).toMatchObject({ id: sheet.item, day: 2 });
    expect(types(sheet.faces[0].blocks)).toEqual(['dayHeader', 'pageTitle', 'step', 'turnHint']);
    expect(sheet.faces[1].blocks[0].params).toEqual({ title: 'Le lendemain matin' });
    sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
    expect(runChecks(pack).filter((c) => c.sheetId === sheet.id)).toEqual([]);
  });

  it('fills a return: the arrival, the echoes and the first night, the second night, the departure', () => {
    const { pack, sheet } = addReturnSkeleton(createPack('expedition'));
    expect(sheet.faces.map((f) => types(f.blocks))).toEqual([
      ['dayHeader', 'pageTitle', 'step', 'turnHint'],
      ['step', 'endBanner', 'nightList'],
      ['endBanner', 'nightList'],
      ['step'],
    ]);
    sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
    expect(runChecks(pack).filter((c) => c.sheetId === sheet.id)).toEqual([]);
  });
});

describe('sheets offered by « Ajouter une feuille »', () => {
  const labels = (type: 'linear' | 'hub' | 'expedition') => sheetChoices(createPack(type)).filter((c) => !c.variantOf).map((c) => c.label);

  it('are the same in every type of pack, the usual ones first', () => {
    const days = DAY_SKELETONS.filter((s) => !s.variantOf).map((s) => s.label);
    const city = ['Lieu', 'Événement', 'Référence simple', 'Référence double'];
    expect(labels('linear')).toEqual([...days, ...city]);
    expect(labels('expedition')).toEqual([...days, 'Retour', 'Remplacement', ...city]);
    expect(labels('hub')).toEqual([...city, ...days]);
  });

  it('offer a return and a replacement to any pack that leaves from a hub', () => {
    const pack = { ...createPack('linear'), links: { hub: { pack: 'h', title: 'Le hub' } } };
    expect(sheetChoices(pack).map((c) => c.label)).toEqual(expect.arrayContaining(['Retour', 'Remplacement']));
  });

  it('add the sheet they show, and leave the pack they are previewed on as it was', () => {
    for (const type of ['linear', 'hub', 'expedition'] as const) {
      const pack = createPack(type);
      const before = JSON.stringify(pack);
      for (const choice of sheetChoices(pack)) {
        const { pack: next, sheet } = choice.add(pack);
        expect(sheet.template).toBe(choice.template);
        expect(next.sheets).toEqual([...pack.sheets, sheet]);
        sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
      }
      expect(JSON.stringify(pack)).toBe(before);
    }
  });
});
