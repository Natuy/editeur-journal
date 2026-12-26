/** Lot 12a: the player elements declared by the author, for Creuxval's sheet and for a troop. */
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it, vi } from 'vitest';
import * as actions from '../src/editor/actions';
import { loadCampaign } from '../src/editor/campaign';
import { exportCampaignFile, parseCampaignFile } from '../src/editor/files';
import { startGameSave } from '../src/editor/game';
import { getState, pack as current } from '../src/editor/store';
import { conditionChoices, enemyOf, listTests, nightRowEffects, proposeCombat, resourceCurve, simulateCombat } from '../src/model/balance';
import { runChecks } from '../src/model/checks';
import { emptyData } from '../src/model/data';
import { effectPhrase, readTexts } from '../src/model/effectText';
import { parse, serialize } from '../src/model/file';
import { defaultCharacterFlap, getGame, parseGame, serializeGame, setGame, type Game } from '../src/model/game';
import { DAY_SKELETONS, addSkeletonSheet } from '../src/model/skeletons';
import { createBlock, createPack, defaultNightRows } from '../src/model/pack';
import { adaptToPlayer, defaultPlayer, mergePlayer, playerElement, possibleBonuses, savedPlayer, testBonus, withoutMissing } from '../src/model/player';
import { rich, testTag, text, toPlain } from '../src/model/richtext';
import { simulateHub } from '../src/model/simulation';
import type { Block, BlockOf, Effect, Pack, PlayerElement } from '../src/model/types';
import { BlockView } from '../src/render/Blocks';
import { RenderContext, type PlayState } from '../src/render/context';
import { packPlayState } from '../src/player/Player';

const gives = (id: string, quantity: string, verb: Effect['verb'] = 'gives'): Effect => ({ verb, target: { kind: 'resource', id }, quantity, certainty: 'always' });

/** A troop: soldiers at two posts, a morale, a purse and a banner. No PV, no Force. */
const TROOP: PlayerElement[] = [
  playerElement('boxes', 'Archers', { id: 'game:archers', words: "archer, archers", boxes: 6, start: 0, counts: 'free', test: true, tiers: [{ from: 1, bonus: 1 }, { from: 3, bonus: 2 }, { from: 6, bonus: 3 }] }),
  playerElement('boxes', 'Lanciers', { id: 'game:lanciers', words: 'lancier, lanciers', boxes: 8, start: 2, counts: 'free', test: true }),
  playerElement('gauge', 'Moral', { id: 'game:moral', words: 'moral, moral', start: 5, max: 10, atZero: 'defeat' }),
  playerElement('value', 'Solde', { id: 'game:solde', words: 'pièce, pièces', start: 20, money: true }),
  playerElement('check', 'Bannière', { id: 'game:banniere', start: 1, reminder: 'Relève le moral.' }),
];

const troopFlap = () => {
  const flap = defaultCharacterFlap();
  flap.faces[0].blocks = [
    createBlock('track', { track: 'game:archers', label: '' }),
    createBlock('track', { track: 'game:lanciers', label: '' }),
    createBlock('counter', { resource: 'game:moral', label: '' }),
    createBlock('counter', { resource: 'game:solde', label: '' }),
    createBlock('checkbox', { ref: { kind: 'element', id: 'game:banniere' }, label: '' }),
  ];
  return flap;
};

function troopPack(type: 'linear' | 'hub' = 'linear'): Pack {
  const pack = createPack(type);
  return { ...pack, data: { ...pack.data, player: structuredClone(TROOP) }, characterFlap: troopFlap() };
}

const html = (block: Block, pack: Pack, play?: PlayState) =>
  renderToString(
    <RenderContext.Provider value={{ numbers: new Map(), data: pack.data, nightRows: defaultNightRows(), pack: { number: 1, numberLabel: '', title: '', synopsis: '', techSheet: '', days: 1 }, resolveAsset: () => undefined, play }}>
      <BlockView block={block} />
    </RenderContext.Provider>,
  );

const memory = (start: Record<string, number | boolean | string> = {}): PlayState => {
  const values = new Map(Object.entries(start));
  return { get: (k) => values.get(k), set: (k, v) => void values.set(k, v) } as PlayState;
};

describe("Creuxval's sheet", () => {
  it('shows each characteristic as four boxes, the first one ticked', () => {
    const pack = createPack();
    for (const id of ['game:force', 'game:agilite', 'game:esprit']) {
      const out = html(createBlock('track', { track: id, label: '' }), pack);
      expect(out.match(/class="track-box/g)).toHaveLength(4);
      expect(out.match(/is-ticked/g)).toHaveLength(1);
      expect(out.indexOf('is-ticked')).toBeLessThan(out.lastIndexOf('track-box'));
    }
    expect(defaultCharacterFlap().faces[0].blocks.filter((b) => b.type === 'track')).toHaveLength(3);
  });

  it('gives a bonus of 1 to 4, and loses what is gained above', () => {
    expect(possibleBonuses(defaultPlayer().find((e) => e.id === 'game:force')!)).toEqual([1, 2, 3, 4]);
    const pack = createPack('hub');
    pack.sheets.find((s) => s.role === 'event')!.faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), effects: [gives('game:force', '9')] }];
    // The simulation lists the game's elements that change.
    expect(simulateHub(pack, 50).series.find((s) => s.key === 'game:force')?.points.at(-1)).toMatchObject({ low: 4, high: 4 });
    const linear = createPack();
    linear.sheets[0].faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), effects: [gives('game:force', '9')] }];
    const row = resourceCurve(linear).resources.find((r) => r.id === 'game:force')!;
    expect(row.ranges[0]).toMatchObject({ low: 4, high: 4 });
  });

  it('keeps its value under the shared key of the game, and starts with one box in play', () => {
    const pack = createPack();
    const shared = memory();
    const play = packPlayState(shared, pack);
    const block = createBlock('track', { track: 'game:esprit', label: '' });
    expect(html(block, pack, play).match(/aria-checked(="true")?[ >]/g)?.length).toBe(1);
    play.set('res:game:esprit', 3);
    expect(shared.get('res:game:esprit')).toBe(3);
  });

  it('reads and writes the boxes in the texts', () => {
    const pack = createPack();
    const step = { ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: text('Coche 1 case de Force. Tu gagnes +1 Esprit et perds 2 PV.') })] };
    pack.sheets[0].faces[0].blocks = [step];
    expect(readTexts(pack, step).map((m) => [m.effect.verb, m.effect.target.id, m.effect.quantity])).toEqual([
      ['gives', 'game:force', '1'],
      ['gives', 'game:esprit', '1'],
      ['consumes', 'game:pv', '2'],
    ]);
    expect(toPlain(effectPhrase(pack, gives('game:agilite', '1'))!)).toBe("coche 1 case d'Agilité");
  });
});

describe('files', () => {
  it('links the characteristics named by a pack of format 6', () => {
    const pack = createPack();
    pack.sheets[0].faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: [testTag('Force', 8)] })], effects: [{ ...gives('game:or', '1'), condition: { kind: 'testSuccess', stat: 'game:force', nd: 8 } }] }, createBlock('enemy')];
    const old = serialize(pack).replaceAll('"game:force"', '"Force"').replace('"version": 7', '"version": 6');
    const { pack: read, migratedFrom } = parse(old);
    expect(migratedFrom).toBe(6);
    expect(serialize(read)).toBe(serialize(pack));
  });

  it('keeps with a pack the elements it uses, and marks them absent when the open game lacks them', () => {
    const pack = troopPack();
    pack.sheets[0].faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: [{ type: 'test', stat: 'game:archers', nd: 8 }] })] }];
    expect(savedPlayer(pack).map((e) => e.name)).toEqual(['Archers']);
    const { pack: read } = parse(serialize(pack));
    const archers = read.data.player.find((e) => e.id === 'game:archers')!;
    expect(archers).toMatchObject({ name: 'Archers', absent: true });
    expect(runChecks(read).some((i) => i.level === 'warning' && i.message.includes("« Archers » n'est pas dans la fiche"))).toBe(true);
    // Saved again, nothing is lost and nothing is added.
    expect(serialize(read)).toBe(serialize(pack));
    // With its own game open, it is an element like any other.
    expect(mergePlayer(TROOP, read.data.player.filter((e) => e.absent)).some((e) => e.absent)).toBe(false);
  });

  it('saves the elements with the game, and brings an older game to the boxes', () => {
    const before = getGame();
    try {
      const game: Game = { ...before, player: TROOP, characterFlap: troopFlap() };
      setGame(game);
      expect(parseGame(serializeGame(game)).player).toEqual(TROOP);
      expect(createPack().data.player).toEqual(TROOP);
    } finally {
      setGame(before);
    }
    const flap = defaultCharacterFlap();
    flap.faces[0].blocks = flap.faces[0].blocks.map((b): Block =>
      b.type === 'track' ? { ...createBlock('counter', { resource: b.params.track, label: '' }), id: b.id } : b.type === 'checkbox' ? { ...b, params: { ref: null, label: b.params.ref!.id === 'game:pioche' ? 'Pioche' : 'Corde', reminder: '' } } : b,
    );
    const { player: _p, ...old } = { ...before, characterFlap: flap };
    const read = parseGame(JSON.stringify({ kind: 'editeur-journal/game', version: 2, game: old }));
    const ofFlap = (f: typeof flap) => f.faces[0].blocks.map((b) => [b.id, b.type, JSON.stringify(b.params)]);
    expect(ofFlap(read.characterFlap)).toEqual(ofFlap({ ...flap, faces: [{ ...flap.faces[0], blocks: flap.faces[0].blocks.map((b, i) => ({ ...defaultCharacterFlap().faces[0].blocks[i], id: b.id }) as Block) }] }));
    expect(read.player).toEqual(defaultPlayer());
  });
});

describe('a troop', () => {
  it('tests on what is left at a post, by tiers', () => {
    const [archers, lancers] = TROOP;
    expect([0, 1, 2, 3, 5, 6].map((v) => testBonus(archers, v))).toEqual([0, 1, 1, 2, 2, 3]);
    expect(possibleBonuses(archers)).toEqual([0, 1, 2, 3]);
    expect(testBonus(lancers, 6)).toBe(6);
  });

  it('strikes out the soldiers lost: the boxes ticked are those no longer there', () => {
    const pack = troopPack();
    const block = createBlock('track', { track: 'game:lanciers', label: '' });
    expect(html(block, pack).match(/is-ticked/g)).toHaveLength(2);
    expect(html(block, pack, memory({ 'res:game:lanciers': 3 })).match(/aria-checked(="true")?[ >]/g)?.length).toBe(5);
    expect(toPlain(effectPhrase(pack, gives('game:archers', '2', 'consumes'))!)).toBe("barre 2 cases d'Archers");
    const step = { ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: text("Barre 2 cases d'Archers, paie 5 pièces et perds 1 moral.") })] };
    pack.sheets[0].faces[0].blocks = [step];
    expect(readTexts(pack, step).map((m) => [m.effect.verb, m.effect.target.id, m.effect.quantity])).toEqual([
      ['consumes', 'game:archers', '2'],
      ['consumes', 'game:solde', '5'],
      ['consumes', 'game:moral', '1'],
    ]);
  });

  it('fights with a post, and loses morale or soldiers', () => {
    const pack = troopPack();
    const block = createBlock('enemy', { attack: text('2d6 + Archers ≥ 9 inflige 3 dégâts.'), intents: [{ range: '1–6', text: text('Tu perds 2 moral.') }], combat: null }) as BlockOf<'enemy'>;
    const { combat, intents } = proposeCombat(block, pack.data);
    expect(combat).toMatchObject({ stat: 'game:archers', threshold: 9, damage: 3 });
    expect(intents[0].effect?.damage).toBe(2);
    const read = { ...block, params: { ...block.params, combat, intents } };
    expect(enemyOf(read, pack.data).life).toBe('game:moral');
    expect(enemyOf({ ...read, params: { ...read.params, combat: { ...combat!, life: 'game:lanciers' } } }, pack.data).life).toBe('game:lanciers');
    expect(simulateCombat(enemyOf(read, pack.data), { pv: 5, stat: 3, rollModifier: 0, damageBonus: 0, variant: false, preparation: false })!.win).toBeGreaterThan(0);
  });

  it('gets skeletons and components made for its sheet, without anything left of the hero', () => {
    for (const { id } of DAY_SKELETONS) {
      const { pack, sheet } = addSkeletonSheet(troopPack(), id);
      const json = JSON.stringify(sheet);
      expect(json).not.toMatch(/game:(force|agilite|esprit|pv|fatigue)"|2d6 \+ Force|perds \d+ PV/);
      expect(runChecks(pack).filter((i) => /fiche du joueur|données du pack\.$/.test(i.message))).toEqual([]);
      expect(() => [listTests(pack), resourceCurve(pack), nightRowEffects]).not.toThrow();
    }
    const [enemy] = adaptToPlayer([createBlock('enemy')], { player: TROOP }) as BlockOf<'enemy'>[];
    expect(enemy.params.combat!.stat).toBe('game:archers');
    expect(proposeCombat(enemy, { ...emptyData(), player: TROOP }).combat).toEqual(enemy.params.combat);
    // The same component for Creuxval's sheet does not change.
    const own = createBlock('enemy');
    expect(adaptToPlayer([own], emptyData())).toEqual([own]);
  });

  it('plays: morale at 0 is a defeat, and the excess of a row is lost', () => {
    const pack = troopPack('hub');
    pack.sheets.find((s) => s.role === 'event')!.faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), effects: [gives('game:moral', '5', 'consumes'), gives('game:lanciers', '7')] }];
    const sim = simulateHub(pack, 50);
    expect(sim.series.find((s) => s.key === 'sim:defeats')?.points.at(-1)).toMatchObject({ low: 1, high: 1 });
    expect(sim.series.find((s) => s.key === 'game:lanciers')?.points.at(-1)).toMatchObject({ low: 8, high: 8 });
  });

  it('works without any element for tests or defeat', () => {
    const base = troopPack();
    const pack = { ...base, data: { ...base.data, player: TROOP.filter((e) => e.kind === 'value') } };
    pack.sheets[0].faces[0].blocks = adaptToPlayer([createBlock('enemy')], pack.data);
    expect((pack.sheets[0].faces[0].blocks[0] as BlockOf<'enemy'>).params.combat).toBeNull();
    expect(() => [runChecks(pack), resourceCurve(pack), listTests(pack)]).not.toThrow();
  });
});

describe('checks', () => {
  const withTest = (pack: Pack, stat: string) => {
    pack.sheets[0].faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: rich('Fais ', { type: 'test', stat, nd: 8 }) })] }];
    return runChecks(pack).map((i) => i.message);
  };

  it('find a test on nothing, on an element that serves no test, or that the flap does not show', () => {
    expect(withTest(createPack(), 'game:gone').some((m) => m.includes('supprimé de la fiche'))).toBe(true);
    expect(withTest(createPack(), 'game:or').some((m) => m.includes('« Or », qui ne sert pas aux tests'))).toBe(true);
    expect(withTest(createPack(), 'game:force').some((m) => /fiche|rabat/.test(m))).toBe(false);
    const bare = createPack();
    bare.characterFlap.faces[0].blocks = [];
    expect(withTest(bare, 'game:force').some((m) => m.includes("le rabat personnage ne l'affiche pas"))).toBe(true);
  });

  it('name a test in the menus by its element', () => {
    const pack = createPack();
    withTest(pack, 'game:agilite');
    expect(conditionChoices(pack, pack.sheets[0].faces[0].blocks[0].id).map((c) => c.label)).toContain('Si réussite : Agilité ND 8');
  });
});

it('removing an element takes its components and the title they leave alone off the flap', () => {
  const flap = defaultCharacterFlap().faces[0].blocks;
  const player = defaultPlayer().filter((e) => !['game:force', 'game:agilite', 'game:esprit'].includes(e.id));
  const left = withoutMissing(flap, { player });
  expect(left.some((b) => b.type === 'track')).toBe(false);
  expect(left.some((b) => b.type === 'sectionTitle' && b.params.text === 'Caractéristiques')).toBe(false);
  expect(left).toHaveLength(flap.length - 4);
});

describe('in the editor', () => {
  it('renames an element in every pack of the campaign, and keeps a sheet in a campaign file', async () => {
    const before = getGame();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    try {
      setGame({ ...before, player: structuredClone(TROOP), characterFlap: troopFlap() });
      const packs = [createPack(), { ...createPack(), number: 2 }].map((pack) => {
        pack.sheets[0].faces[0].blocks = [{ ...createBlock('step', { title: 'x' }), children: [createBlock('paragraph', { text: [{ type: 'test', stat: 'game:archers', nd: 8 }] })] }];
        return { pack, assets: new Map(), dir: pack.id };
      });
      loadCampaign('Troupe', packs);
      startGameSave();
      actions.updatePlayer(current().data.player.map((e) => (e.id === 'game:archers' ? { ...e, name: 'Arbalétriers' } : e)), 'name');
      const others = getState().campaign!.entries.filter((_, i) => i !== getState().campaign!.current);
      expect(others.map((e) => e.history.present.data.player[0].name)).toEqual(['Arbalétriers']);
      expect(getGame().player[0].name).toBe('Arbalétriers');
      const read = await parseCampaignFile(await (await exportCampaignFile('Troupe', packs, getGame())).text());
      expect(read.game!.player).toEqual(getGame().player);
      expect(read.gameNote).toBeUndefined();
      actions.removePlayerElement('game:lanciers');
      expect(current().characterFlap.faces[0].blocks).toHaveLength(4);
      actions.placeElement(actions.addPlayerElement('gauge'));
      expect(current().characterFlap.faces[0].blocks.at(-1)).toMatchObject({ type: 'counter', params: { max: 10 } });
    } finally {
      setGame(before);
      vi.unstubAllGlobals();
    }
  });
});
