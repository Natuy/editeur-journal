import { describe, expect, it } from 'vitest';
import { readChecks } from '../src/model/effects';
import { emptyData } from '../src/model/data';
import { compareEffects } from '../src/model/effectText';
import { FILE_VERSION, parse, serialize } from '../src/model/file';
import { createBlock, createPack, findBlock, insertBlock, topBlock } from '../src/model/pack';
import { checkFace } from '../src/model/placement';
import { keyword, rich, testTag, toPlain } from '../src/model/richtext';
import { filterRank } from '../src/editor/suggest';
import { examplePack } from '../src/samples/creuxval/pack';

describe('file format 1 → 2', () => {
  const v1 = {
    kind: 'editeur-journal/pack',
    version: 1,
    pack: {
      id: 'p',
      number: 1,
      title: 'T',
      synopsis: '',
      newRule: '',
      firstStepNumber: 1,
      sheets: [
        {
          id: 's',
          template: 'double',
          role: 'day',
          days: [2],
          faces: [
            {
              id: 'f',
              blocks: [
                { id: 'a', type: 'dayHeader', params: { day: 2, subtitle: '', environmentIcon: '◐', environmentName: 'Obscur', defeatSymbol: '◆' } },
                { id: 'b', type: 'dayHeader', params: { day: 3, subtitle: '', environmentIcon: '◐', environmentName: 'Obscur', defeatSymbol: '◆' } },
                { id: 'c', type: 'nightList', params: { questTitle: '', rows: [] } },
              ],
            },
            { id: 'f2', blocks: [] },
            { id: 'f3', blocks: [] },
            { id: 'f4', blocks: [] },
          ],
        },
      ],
    },
  };

  it('turns typed environments into pack data and keeps night rows as typed', () => {
    const { pack, version } = parse(JSON.stringify(v1));
    expect(version).toBe(FILE_VERSION);
    expect(pack.data.environments).toHaveLength(1);
    expect(pack.data.environments[0]).toMatchObject({ name: 'Obscur', icon: '◐' });
    const [a, b, c] = pack.sheets[0].faces[0].blocks;
    expect(a.params).toEqual({ day: 2, subtitle: '', environment: pack.data.environments[0].id, defeatSymbol: '◆' });
    expect((b.params as { environment: string }).environment).toBe(pack.data.environments[0].id);
    expect((c.params as { common: boolean }).common).toBe(false);
    expect(pack.questFlap.faces).toHaveLength(1);
    expect(pack.nightRows.map((r) => r.action)).toEqual(['Journée', 'Ration', 'Torche']);
  });

  it('round-trips the example pack', () => {
    const pack = examplePack();
    expect(parse(serialize(pack)).pack).toEqual(pack);
  });
});

describe('nesting', () => {
  it('finds and inserts blocks at any depth (track in an enemy in a step)', () => {
    let pack = createPack();
    const face = pack.sheets[0].faces[0];
    const step = createBlock('step');
    const enemy = createBlock('enemy');
    const track = createBlock('track');
    pack = insertBlock(pack, step, { faceId: face.id, index: 0 });
    pack = insertBlock(pack, enemy, { faceId: face.id, parentId: step.id, index: 0 });
    pack = insertBlock(pack, track, { faceId: face.id, parentId: enemy.id, index: 0 });
    expect(findBlock(pack, track.id)?.parent?.id).toBe(enemy.id);
    expect(topBlock(pack, track.id)?.id).toBe(step.id);
    expect(checkFace(pack.sheets[0].faces[0], 'dayFace')).toEqual([]);
  });

  it('refuses a component outside its surfaces or containers', () => {
    const counter = createBlock('counter');
    const step = createBlock('step');
    step.children = [createBlock('sectionTitle')];
    const issues = checkFace({ id: 'f', blocks: [counter, step] }, 'dayFace');
    expect(issues.map((i) => i.blockId)).toEqual([counter.id, step.children[0].id]);
    expect(checkFace({ id: 'f', blocks: [counter] }, 'questFlap')).toEqual([]);
    expect(checkFace({ id: 'f', blocks: [createBlock('rulesBox')] }, 'creationSheet')).toEqual([]);
    expect(checkFace({ id: 'f', blocks: [createBlock('rulesBox')] }, 'dayFace')).toHaveLength(1);
  });
});

describe('effects', () => {
  it('reads tests and combats, and proposes an effect per linked keyword', () => {
    const step = createBlock('step');
    const lm = { kind: 'landmark' as const, id: 'lm' };
    const other = { kind: 'landmark' as const, id: 'other' };
    step.children = [
      createBlock('paragraph', { text: rich(testTag('Esprit', 9), ' Si tu réussis, coche ', keyword('Pompe', lm), '.') }),
      createBlock('paragraph', { text: rich('Si tu as ', keyword('Autre', other), ', rien.') }),
      createBlock('enemy', { name: 'Rampeur' }),
    ];
    expect(readChecks(step, emptyData())).toEqual(['Test Esprit ND 9', 'Combat : Rampeur']);
    const proposed = () => compareEffects(createPack(), step).toDeclare.map((m) => m.effect);
    expect(proposed().map((e) => [e.verb, e.target.id])).toEqual([
      ['gives', 'lm'],
      ['requires', 'other'],
    ]);
    step.effects = [{ verb: 'gives', target: { kind: 'landmark', id: 'lm' }, quantity: '', certainty: 'always' }];
    expect(proposed().map((e) => e.target.id)).toEqual(['other']);
  });

  it('carries the effects of the prototype map in the example', () => {
    const pack = examplePack();
    // §0–§16 on the sheets, plus the three steps of the map's « Bilan » column (§17–19).
    const steps = [...pack.sheets, pack.folder].flatMap((s) => s.faces.flatMap((f) => f.blocks.filter((b) => b.type === 'step')));
    expect(steps.filter((s) => s.effects?.length).length).toBe(19);
  });
});

describe('autocompletion', () => {
  it('ranks names starting with the query first, accents ignored', () => {
    const items = [{ label: 'Rumeur : pompe', detail: 'Repère' }, { label: 'Pompe réparée', detail: 'Repère' }, { label: 'Éclats', detail: 'Ressource' }];
    expect(filterRank(items, 'pomp').map((i) => i.label)).toEqual(['Pompe réparée', 'Rumeur : pompe']);
    expect(filterRank(items, 'ecl').map((i) => i.label)).toEqual(['Éclats']);
  });

  it('shows linked keywords with the current name in plain text', () => {
    const pack = examplePack();
    const lm = pack.data.landmarks[0];
    expect(toPlain(rich(keyword('ancien', { kind: 'landmark', id: lm.id })), { data: pack.data, numbers: new Map() })).toBe(lm.name);
  });
});
