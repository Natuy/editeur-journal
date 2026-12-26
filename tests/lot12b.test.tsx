/** Lot 12b: groups and slots, for a ship with its crew and for a party of adventurers. */
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { suggestItems } from '../src/editor/suggestions';
import * as actions from '../src/editor/actions';
import { pack as current } from '../src/editor/store';
import { enemyOf, nightRowEffects, proposeCombat, resourceCurve } from '../src/model/balance';
import { runChecks } from '../src/model/checks';
import { compareEffects, effectPhrase, readTexts } from '../src/model/effectText';
import { effectTargetName } from '../src/model/data';
import { parse, serialize } from '../src/model/file';
import { defaultCharacterFlap, defaultGame, getGame, parseGame, serializeGame, setGame } from '../src/model/game';
import { createBlock, createPack, defaultNightRows } from '../src/model/pack';
import { allowedTypes } from '../src/model/placement';
import { adaptToPlayer, aimAt, aimChoices, countUses, elementName, findElement, groupCopy, isOpenAim, playerElement, savedPlayer, startValue, testable, usedElements } from '../src/model/player';
import { rich, testTag, text, toPlain } from '../src/model/richtext';
import { simulateHub } from '../src/model/simulation';
import { buildStepMap } from '../src/model/stepmap';
import type { Block, Effect, EffectCondition, Pack, PlayerElement } from '../src/model/types';
import { BlockView } from '../src/render/Blocks';
import { RenderContext, type PlayState } from '../src/render/context';
import { packPlayState } from '../src/player/Player';

const skill = (id: string, name: string, start = 0) => playerElement('boxes', name, { id, start, test: true });

const SHIP: PlayerElement[] = [
  playerElement('gauge', 'Coque', { id: 'game:coque', words: 'coque, coque', start: 12, max: 12, atZero: 'defeat' }),
  playerElement('value', 'Carburant', { id: 'game:carburant', words: 'carburant, carburant', start: 6 }),
  playerElement('group', 'Équipage', {
    id: 'game:equipage',
    members: [skill('game:pilotage', 'Pilotage'), skill('game:tir', 'Tir'), skill('game:machines', 'Machines'), playerElement('check', 'Blessé', { id: 'game:blesse', reminder: '−1 à ses tests.' })],
    copies: [
      groupCopy('Mara', { id: 'mara', starts: { 'game:tir': 3, 'game:pilotage': 1 } }),
      groupCopy('Oslo', { id: 'oslo', starts: { 'game:pilotage': 2 } }),
      groupCopy('', { id: 'recrue', starts: { 'game:machines': 1 } }),
    ],
  }),
  playerElement('slot', 'Poste de pilotage', { id: 'game:poste-pilotage', group: 'game:equipage', holder: 'oslo' }),
  playerElement('slot', 'Poste de tir', { id: 'game:poste-tir', group: 'game:equipage', holder: 'mara' }),
  playerElement('slot', 'Salle des machines', { id: 'game:poste-machines', group: 'game:equipage', holder: '' }),
];

const PARTY: PlayerElement[] = [
  playerElement('value', 'Or', { id: 'game:or', words: "or, or, pièce d'or, pièces d'or", start: 8, money: true }),
  playerElement('value', 'Rations', { id: 'game:rations', words: 'ration, rations', start: 4 }),
  playerElement('group', 'Aventuriers', {
    id: 'game:aventuriers',
    members: [skill('game:av-force', 'Force', 1), skill('game:av-agilite', 'Agilité', 1), skill('game:av-esprit', 'Esprit', 1), playerElement('gauge', 'PV', { id: 'game:av-pv', words: 'PV, PV', start: 8, max: 8 }), playerElement('check', 'A agi', { id: 'game:av-agi' })],
    copies: [
      groupCopy('Brune', { id: 'brune', starts: { 'game:av-force': 3 } }),
      groupCopy('Lise', { id: 'lise', starts: { 'game:av-agilite': 3 } }),
      groupCopy('Odon', { id: 'odon', starts: { 'game:av-esprit': 3, 'game:av-pv': 6 } }),
      groupCopy('Tibo', { id: 'tibo' }),
    ],
  }),
];

const fx = (verb: Effect['verb'], id: string, quantity: string, condition?: EffectCondition): Effect => ({
  verb,
  target: { kind: 'resource', id },
  quantity,
  certainty: condition ? 'possible' : 'always',
  ...(condition ? { condition } : {}),
});

function packWith(player: PlayerElement[], flap: Block[], blocks: Block[], type: 'linear' | 'hub' = 'linear'): Pack {
  const pack = createPack(type);
  const characterFlap = defaultCharacterFlap();
  characterFlap.faces[0].blocks = flap;
  const next: Pack = { ...pack, nightRows: [], data: { ...pack.data, player: structuredClone(player) }, characterFlap };
  const sheet = type === 'hub' ? next.sheets.find((s) => s.role === 'event')! : next.sheets[0];
  sheet.faces[0].blocks = [...(type === 'hub' ? [] : [createBlock('dayHeader', { day: 1, defeatSymbol: '' })]), ...blocks, ...(type === 'hub' ? [] : [createBlock('endBanner'), createBlock('nightList', { common: false, rows: [{ action: 'Dormir', status: 'mandatory', effect: '', quest: false }] })])];
  return next;
}

/** « Le convoi »: a test at a post, its consequences, then a fight that wears the hull down. */
function shipPack(type: 'linear' | 'hub' = 'linear'): Pack {
  const tir = 'game:tir#game:poste-tir';
  const failed: EffectCondition = { kind: 'testFailure', stat: tir, nd: 8 };
  return packWith(
    SHIP,
    [
      createBlock('counter', { resource: 'game:coque', label: '', max: 12, start: null }),
      createBlock('counter', { resource: 'game:carburant', label: '', start: null }),
      createBlock('slot', { slot: 'game:poste-pilotage', label: '' }),
      createBlock('slot', { slot: 'game:poste-tir', label: '' }),
      createBlock('slot', { slot: 'game:poste-machines', label: '' }),
      createBlock('groupSheet', { group: 'game:equipage' }),
    ],
    [
      {
        ...createBlock('step', { title: 'Le convoi' }),
        effects: [fx('consumes', 'game:coque', '2', failed), fx('gives', 'game:blesse#actor', '', failed), fx('consumes', 'game:carburant', '1')],
        children: [
          createBlock('paragraph', { text: rich(testTag(tir, 8), '. Si tu échoues, perds 2 de coque. Dans tous les cas, retire 1 carburant.') }),
          createBlock('enemy', {
            name: 'La corvette',
            hp: 6,
            attack: text('2d6 + Tir (poste de tir) ≥ 7 inflige 2 dégâts.'),
            intents: [{ range: '1–6', text: text('Tu perds 1 de coque.'), effect: { damage: 1, heal: 0, nextAttack: 0 } }],
            combat: { stat: tir, threshold: 7, damage: 2, variant: null, preparation: null },
          }),
        ],
      },
    ],
    type,
  );
}

function partyPack(type: 'linear' | 'hub' = 'linear'): Pack {
  const any = 'game:av-force#any';
  return packWith(
    PARTY,
    [createBlock('counter', { resource: 'game:or', label: '', start: null }), createBlock('counter', { resource: 'game:rations', label: '', start: null }), createBlock('groupSheet', { group: 'game:aventuriers' })],
    [
      {
        ...createBlock('step', { title: 'La herse' }),
        effects: [fx('consumes', 'game:av-pv#actor', '2', { kind: 'testFailure', stat: any, nd: 8 }), fx('gives', 'game:av-pv#all', '1'), fx('consumes', 'game:av-pv#odon', '1')],
        children: [
          createBlock('paragraph', { text: rich(testTag(any, 8), '. Si tu échoues, perds 2 PV (qui agit).') }),
          createBlock('paragraph', { text: text('Chacun récupère 1 PV. Odon perd 1 PV.') }),
        ],
      },
    ],
    type,
  );
}

const html = (block: Block, pack: Pack, play?: PlayState) =>
  renderToString(
    <RenderContext.Provider value={{ numbers: new Map(), data: pack.data, nightRows: defaultNightRows(), pack: { number: 1, numberLabel: '', title: '', synopsis: '', techSheet: '', days: 1 }, resolveAsset: () => undefined, play }}>
      <BlockView block={block} />
    </RenderContext.Provider>,
  );
const plain = (out: string) => out.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const memory = (): PlayState => {
  const values = new Map<string, unknown>();
  return { get: (k: string) => values.get(k), set: (k: string, v: unknown) => void values.set(k, v) } as PlayState;
};
const messages = (pack: Pack) => runChecks(pack).map((i) => i.message);

describe('aiming at a copy', () => {
  const { data } = shipPack();

  it('names the copy, the post, or leaves the choice to the player', () => {
    expect(['mara', 'game:poste-tir', 'any', 'all', 'actor'].map((who) => elementName(aimAt('game:tir', who), data))).toEqual(['Tir (Mara)', 'Tir (poste de tir)', 'Tir (au choix)', 'Tir (tous)', 'Tir (qui agit)']);
    expect(elementName('game:tir#recrue', data)).toBe('Tir (Équipage n° 3)');
    expect(findElement(data, 'game:tir#partie')).toBeUndefined();
  });

  it("takes the copy's own value, the holder's, or the best one", () => {
    const start = (id: string) => startValue(findElement(data, id)!);
    expect([start('game:tir#mara'), start('game:tir#oslo'), start('game:pilotage#game:poste-pilotage'), start('game:tir#any')]).toEqual([3, 0, 2, 3]);
    expect(isOpenAim(data, 'game:tir#mara')).toBe(false);
    expect(isOpenAim(data, 'game:tir#any')).toBe(true);
    expect(isOpenAim(data, 'game:coque')).toBe(false);
  });

  it('lists each element once in the menus, and every aim in the « / » menu', () => {
    expect(testable(data).map((e) => e.id)).toEqual(['game:pilotage#any', 'game:tir#any', 'game:machines#any']);
    expect(aimChoices(data, 'game:tir#any', 'test').map((c) => c.who)).toEqual(['any', 'mara', 'oslo', 'game:poste-pilotage', 'game:poste-tir', 'game:poste-machines']);
    expect(aimChoices(data, 'game:tir#any', 'effect').map((c) => c.who)).toContain('all');
  });
});

describe('the two flap components', () => {
  it('are allowed on the character flap only', () => {
    expect(allowedTypes('characterFlap')).toEqual(expect.arrayContaining(['slot', 'groupSheet']));
    for (const surface of ['questFlap', 'dayFace', 'creationSheet'] as const) expect(allowedTypes(surface)).not.toEqual(expect.arrayContaining(['slot']));
  });

  it('show a frame per copy, with an empty line for the name of a recruit', () => {
    const pack = shipPack();
    const out = html(createBlock('groupSheet', { group: 'game:equipage' }), pack);
    expect(out.match(/class="group-copy"/g)).toHaveLength(3);
    expect(out.match(/name-line/g)).toHaveLength(1);
    expect(out.match(/is-ticked/g)).toHaveLength(3 + 1 + 2 + 1);
    expect(plain(out)).toBe('Mara Pilotage Tir Machines Blessé −1 à ses tests. Oslo Pilotage Tir Machines Blessé −1 à ses tests. Pilotage Tir Machines Blessé −1 à ses tests.');
  });

  it('show a post and who holds it', () => {
    const pack = shipPack();
    expect(plain(html(createBlock('slot', { slot: 'game:poste-tir', label: '' }), pack))).toBe('Poste de tir : Mara');
    expect(html(createBlock('slot', { slot: 'game:poste-machines', label: '' }), pack)).toContain('name-line');
    expect(plain(html(createBlock('slot', { slot: '', label: 'Vigie' }), pack))).toBe('Vigie :');
  });

  it('are played: posts offer the crew, a recruit takes the name written, all of it shared between packs', () => {
    const pack = shipPack();
    const shared = memory();
    const play = packPlayState(shared, pack);
    play.set('name:game:recrue', 'Ines');
    play.set('slot:game:poste-machines', 'recrue');
    play.set('check:element:game:blesse#mara', true);
    play.set('res:game:tir#oslo', 2);
    const other = packPlayState(shared, { ...pack, id: 'autre' });
    expect(html(createBlock('slot', { slot: 'game:poste-machines', label: '' }), pack, other)).toMatch(/<option selected value="recrue">Ines/);
    const sheet = html(createBlock('groupSheet', { group: 'game:equipage' }), pack, other);
    expect(sheet).toContain('value="Ines"');
    // Mara 1 + 3 boxes and wounded; Oslo 2 + 2; the recruit 1.
    expect(sheet.match(/aria-checked(="true")?[ >]/g)).toHaveLength(4 + 1 + 4 + 1);
  });
});

describe('a short ship pack', () => {
  it('passes the checks', () => {
    expect(messages(shipPack())).toEqual([]);
  });

  it('prints who makes the test, and declares what its text says', () => {
    const pack = shipPack();
    const step = pack.sheets[0].faces[0].blocks[1];
    expect(plain(html(step.children![0], pack))).toContain('Test Tir (poste de tir) ND 8');
    const found = compareEffects(pack, step);
    expect([found.toDeclare, found.differing]).toEqual([[], []]);
    expect(found.toWrite).toEqual([1]);
    expect(toPlain(effectPhrase(pack, step.effects![1])!)).toBe('coche Blessé (qui agit)');
  });

  it('reads the attack with its post, marked approximate, and keeps the copy chosen by hand', () => {
    const pack = shipPack();
    const enemy = pack.sheets[0].faces[0].blocks[1].children![1] as Extract<Block, { type: 'enemy' }>;
    expect(proposeCombat(enemy, pack.data).combat).toMatchObject({ stat: 'game:tir#game:poste-tir', threshold: 7, damage: 2 });
    expect(enemyOf(enemy, pack.data)).toMatchObject({ life: 'game:coque', approximate: true });
    enemy.params.attack = text('2d6 + Tir ≥ 7 inflige 2 dégâts.');
    enemy.params.combat!.stat = 'game:tir#mara';
    expect(proposeCombat(enemy, pack.data).combat!.stat).toBe('game:tir#mara');
    expect(enemyOf(enemy, pack.data).approximate).toBe(false);
  });

  it('is played by the simulation, the wound going to who holds the post', () => {
    const series = simulateHub(shipPack('hub'), 400).series;
    const wounded = (who: string) => series.find((s) => s.key === `game:blesse#${who}`)!.points.at(-1)!.high;
    expect([wounded('mara'), wounded('oslo'), wounded('recrue')]).toEqual([1, 0, 0]);
  });

  it('has one row per element on the step map, which says who', () => {
    const rows = buildStepMap(shipPack()).groups.flatMap((g) => g.rows);
    const row = rows.find((r) => r.label === 'Test de Tir · Équipage')!;
    expect([...row.cells.values()][0]).toMatchObject({ text: 'ND 8 (poste de tir)' });
    expect(buildStepMap(partyPack()).groups.flatMap((g) => g.rows).map((r) => r.label)).toContain('PV · Aventuriers');
  });

  it('is kept whole in its file, and in the game file', () => {
    const pack = shipPack();
    expect(savedPlayer(pack).map((e) => e.id)).toEqual(['game:coque', 'game:carburant', 'game:equipage', 'game:poste-tir']);
    const before = getGame();
    setGame({ ...defaultGame(), player: structuredClone(SHIP) });
    expect(parse(serialize(pack)).pack.data.player).toEqual(SHIP);
    expect(parseGame(serializeGame(getGame())).player).toEqual(SHIP);
    setGame(before);
    // Opened without its game, the pack still names its crew.
    const alone = parse(serialize(pack)).pack;
    expect(elementName('game:tir#game:poste-tir', alone.data)).toBe('Tir (poste de tir)');
    expect(messages(alone).some((m) => m.includes("n'est pas dans la fiche du joueur ouverte"))).toBe(true);
  });
});

describe('a short adventurers pack', () => {
  it('passes the checks, and its texts say what is declared', () => {
    const pack = partyPack();
    expect(messages(pack)).toEqual([]);
    const found = compareEffects(pack, pack.sheets[0].faces[0].blocks[1]);
    expect([found.toDeclare, found.differing, found.toWrite]).toEqual([[], [], []]);
  });

  it('reads whom a sentence speaks of', () => {
    const pack = partyPack();
    const read = (value: string) => readTexts(pack, { ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: text(value) })] }).map((m) => [m.effect.verb, m.effect.target.id, m.effect.quantity]);
    expect(read('Lise perd 2 PV.')).toEqual([['consumes', 'game:av-pv#lise', '2']]);
    expect(read('Perds 2 PV (Odon).')).toEqual([['consumes', 'game:av-pv#odon', '2']]);
    expect(read('Lise prend la clé. Perds 1 PV.')).toEqual([['consumes', 'game:av-pv#any', '1']]);
    expect(read('Coche 1 case de Force (Tibo).')).toEqual([['gives', 'game:av-force#tibo', '1']]);
    expect(toPlain(effectPhrase(pack, fx('consumes', 'game:av-pv#lise', '2'))!)).toBe('perds 2 PV (Lise)');
    const night = (effect: string) => nightRowEffects({ action: '', effect, status: 'mandatory', quest: false }, pack).map((e) => e.target.id);
    expect(night('+1 PV')).toEqual(['game:av-pv#all']);
    expect(night('+1 PV (Lise)')).toEqual(['game:av-pv#lise']);
  });

  it('counts an open choice as possible for each copy, and says it is approximate', () => {
    const { resources } = resourceCurve(partyPack());
    const last = (who: string) => resources.find((r) => r.id === `game:av-pv#${who}`)!.ranges.at(-1);
    // Lise: maybe −2, +1; Odon: the same, then −1 for sure.
    expect(last('lise')).toMatchObject({ low: 7, high: 9, approximate: true });
    expect(last('odon')).toMatchObject({ low: 4, high: 6 });
    expect(resources.map((r) => r.name)).toContain('PV (Brune)');
  });

  it('is played: the strongest makes the test and takes the blow', () => {
    const series = simulateHub(partyPack('hub'), 400).series;
    const at = (who: string) => series.find((s) => s.key === `game:av-pv#${who}`)!.points.at(-1)!;
    // The maximum is 8: what is gained above is lost.
    expect(at('brune').low).toBeLessThan(at('tibo').low);
    expect(at('tibo')).toMatchObject({ low: 8, high: 8 });
    expect(at('odon')).toMatchObject({ low: 6, high: 6 });
  });

  it('takes a skeleton written for Creuxval', () => {
    const pack = partyPack();
    const step = { ...createBlock('step', { title: 'x' }), effects: [fx('consumes', 'game:pv', '1', { kind: 'testFailure', stat: 'game:force', nd: 7 })], children: [createBlock('paragraph', { text: rich(testTag('game:force', 7)) })] };
    const [out] = adaptToPlayer([step], pack.data);
    expect(out.effects![0]).toMatchObject({ target: { id: 'game:av-pv#any' }, condition: { stat: 'game:av-force#any' } });
  });
});

describe('checks', () => {
  const change = (patch: (pack: Pack) => void, from = shipPack()) => {
    patch(from);
    return messages(from).join('\n');
  };
  it('reports a slot without its group, a copy that is gone, a group left empty', () => {
    expect(change((p) => (p.data.player = p.data.player.filter((e) => e.kind !== 'group')))).toMatch(/« Poste de tir » attend un membre d'un groupe supprimé/);
    const crew = (p: Pack) => p.data.player.find((e) => e.kind === 'group')!;
    expect(change((p) => ((crew(p).copies = []), undefined))).toMatch(/n'a aucun exemplaire/);
    expect(change((p) => ((crew(p).copies = crew(p).copies!.slice(1)), undefined), withStat(shipPack(), 'game:tir#mara'))).toMatch(/balise de test vise un élément supprimé/);
  });

  it('refuses a test made by everyone, and a consequence without a test', () => {
    expect(change((p) => void withStat(p, 'game:tir#all'))).toMatch(/Une balise de test vise « Tir \(tous\) »/);
    const pack = partyPack();
    pack.sheets[0].faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), effects: [fx('consumes', 'game:av-pv#actor', '1')] }];
    expect(messages(pack).join('\n')).toMatch(/n'a ni test ni combat/);
  });

  it('asks to show the group and the post that a pack uses', () => {
    const out = change((p) => (p.characterFlap.faces[0].blocks = []));
    expect(out).toMatch(/« Tir » sert ici, mais le rabat/);
    expect(out).toMatch(/L'emplacement « Poste de tir » sert ici/);
  });
});

function withStat(pack: Pack, stat: string): Pack {
  pack.sheets[0].faces[0].blocks[1].children![0] = createBlock('paragraph', { text: rich(testTag(stat, 8)) });
  return pack;
}

describe('uses', () => {
  it('counts the copies, the posts and the elements of a group', () => {
    const content = shipPack().sheets;
    expect(countUses(content, 'game:tir')).toBe(4);
    expect(countUses(content, 'game:poste-tir')).toBe(4);
    expect(usedElements(SHIP, [{ stat: 'game:tir#mara' }]).map((e) => e.id)).toEqual(['game:equipage']);
  });
});

describe('the panel', () => {
  it('adds a group and a slot, places them, and leaves the slot to the checks when the group goes', () => {
    const group = actions.addPlayerElement('group');
    const slot = actions.addPlayerElement('slot');
    const element = (id: string) => current().data.player.find((e) => e.id === id)!;
    expect(element(slot)).toMatchObject({ kind: 'slot', group });
    expect(element(group).members).toHaveLength(1);
    actions.placeElement(group);
    actions.placeElement(slot);
    expect(current().characterFlap.faces[0].blocks.slice(-2).map((b) => b.type)).toEqual(['groupSheet', 'slot']);
    const talent = `${element(group).members![0].id}#any`;
    expect(effectTargetName(current(), { kind: 'resource', id: talent })).toBe('Talent (au choix)');
    expect(suggestItems('/', 'test talent').map((i) => i.label)).toContain('Test Talent (Premier membre) ND 8');
    actions.removePlayerElement(group);
    expect(current().characterFlap.faces[0].blocks.some((b) => b.type === 'groupSheet')).toBe(false);
    expect(messages(current()).join('\n')).toMatch(/attend un membre d'un groupe supprimé/);
  });
});
