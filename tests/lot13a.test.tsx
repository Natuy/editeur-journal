/** Lot 13a: an empty universe, the list of what is left to adapt, the sample page. */
import { renderToString } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as actions from '../src/editor/actions';
import { newPack } from '../src/editor/fileActions';
import { resetCharacterFlap, resetCreationSheet, startGameSave } from '../src/editor/game';
import { getState, pack as current } from '../src/editor/store';
import { enterUniverse } from '../src/editor/universe';
import { leftovers } from '../src/model/adapt';
import { CATALOG } from '../src/model/catalog';
import { runChecks } from '../src/model/checks';
import { parse, serialize } from '../src/model/file';
import { blankGame, defaultGame, forgetGame, getGame, knownGames, newGame, parseGame, serializeGame, setGame } from '../src/model/game';
import { allSheets, createBlock, createPack } from '../src/model/pack';
import { adaptToPlayer, playerElement } from '../src/model/player';
import { samplePage } from '../src/model/sample';
import { addSkeletonSheet, DAY_SKELETONS } from '../src/model/skeletons';
import { rich, testTag, text } from '../src/model/richtext';
import type { Block, BlockType, Pack } from '../src/model/types';
import { DEFAULT_WORDS } from '../src/model/universe';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';

vi.stubGlobal('confirm', () => true);
beforeEach(() => setGame(defaultGame()));
afterEach(() => {
  setGame(defaultGame());
  for (const g of knownGames()) forgetGame(g.universe.id);
});

const SHIP = () => [
  playerElement('gauge', 'Coque', { id: 'game:coque', words: 'coque, coque', start: 12, max: 12, atZero: 'defeat' }),
  playerElement('boxes', 'Tir', { id: 'game:tir', start: 2, test: true }),
];
const SHIP_FLAP = () => [createBlock('counter', { resource: 'game:coque', label: '', max: 12, start: null }), createBlock('track', { track: 'game:tir', label: '' })];

const texts = (p: Pack) => leftovers(p).map((l) => l.text);
const keepAll = (p: Pack): Pack => ({ ...p, data: { ...p.data, universe: { ...p.data.universe, kept: leftovers(p).flatMap((l) => l.keep) } } });

describe('An empty universe', () => {
  it('holds no element, no night, and nothing of Creuxval but its words and look', () => {
    const game = blankGame('Le Convoi');
    expect([game.player, game.universe.nightRows, game.echoes, game.library]).toEqual([[], [], [], []]);
    expect(game.universe.words).toEqual(DEFAULT_WORDS);
    // Without the ids, drawn at random: « …pv… » may turn up in one.
    expect(JSON.stringify([game.characterFlap, game.creationSheet], (k, v) => (k === 'id' ? undefined : v))).not.toMatch(/game:|PV|torche|Force|fatigue/i);
    expect(JSON.stringify(game.creationSheet)).toContain('2d6');
    expect(parseGame(serializeGame(game))).toEqual(game);
  });

  it('never gives a new component or skeleton an element of Creuxval', () => {
    setGame(blankGame('Vide'));
    const { data } = createPack();
    for (const type of Object.keys(CATALOG) as BlockType[]) expect(JSON.stringify(adaptToPlayer([createBlock(type)], data)), type).not.toContain('"game:');
    const enemy = adaptToPlayer([createBlock('enemy')], data)[0] as Extract<Block, { type: 'enemy' }>;
    expect(enemy.params.combat).toBeNull();
    const tag = adaptToPlayer([createBlock('paragraph', { text: rich(testTag('Force', 8)) })], data);
    expect(JSON.stringify(tag)).toContain('"stat":""');
    for (const { id } of DAY_SKELETONS) expect(JSON.stringify(addSkeletonSheet(createPack(), id).pack), id).not.toMatch(/"(game:|Force)/);
  });

  it('does not offer an element that only an older pack still names', () => {
    const absent = { ...playerElement('boxes', 'Force', { id: 'game:force', test: true }), absent: true };
    expect(JSON.stringify(adaptToPlayer([createBlock('enemy')], { player: [absent] }))).not.toContain('game:force');
  });

  it('asks to choose the element of a test that has none', () => {
    setGame(blankGame('Vide'));
    const p = createPack();
    p.sheets[0].faces[0].blocks = [createBlock('paragraph', { text: rich(testTag('', 8)) })];
    expect(runChecks(p).map((i) => i.message).join()).toContain('ne dit pas quel élément du joueur');
  });

  it('is created from the menu, and its sheets go back to empty ones', () => {
    newPack('linear', undefined, 'Le Convoi', true);
    startGameSave();
    expect(getGame().universe).toMatchObject({ name: 'Le Convoi', origin: { kind: 'blank' } });
    expect(current().data.player).toEqual([]);
    resetCharacterFlap();
    resetCreationSheet();
    expect(JSON.stringify([current().characterFlap, current().creationSheet], (k, v) => (k === 'id' ? undefined : v))).not.toMatch(/Points de vie|Fatigue|trait/);
  });

  it('once filled in, gives a short pack without any error', () => {
    const game = blankGame('Le Convoi');
    game.player = SHIP();
    game.characterFlap.faces[0].blocks.push(...SHIP_FLAP());
    game.universe.words.defeat = 'Coque à 0 : encart';
    setGame(game);
    const p = createPack();
    const defeat = { id: 'd1', symbol: '◆', title: 'Épave', text: [text('Tu dérives.')] };
    p.data.defeats = [defeat] as unknown as Pack['data']['defeats'];
    p.folder.faces[1].blocks = [createBlock('defeatBox', { defeat: 'd1' })];
    p.sheets[0].faces[0].blocks = [
      createBlock('dayHeader', { day: 1, defeatSymbol: '◆' }),
      { ...createBlock('step', { title: 'La corvette' }), children: adaptToPlayer([createBlock('enemy')], p.data) } as Block,
      createBlock('endBanner'),
      createBlock('nightList', { common: false, rows: [{ action: 'Dormir', status: 'mandatory', effect: '', quest: false }] }),
    ];
    expect(runChecks(p).filter((i) => i.level === 'error').map((i) => i.message)).toEqual([]);
    expect(leftovers(p)).toEqual([]);
  });
});

describe('« À adapter »', () => {
  it('has nothing to say of Creuxval', () => {
    expect(leftovers(createPack())).toEqual([]);
  });

  it('lists the texts of the copy, and drops one as soon as it is rewritten', () => {
    setGame(newGame('Le Convoi'));
    const p = createPack();
    const list = leftovers(p);
    expect(new Set(list.map((l) => l.place))).toEqual(new Set(['flap', 'creation', 'night']));
    expect(list.every((l) => l.same && !l.missing.length)).toBe(true);
    expect(texts(p)).toContain('Torche : −3 fatigue');
    p.data.universe.nightRows[2] = { ...p.data.universe.nightRows[2], action: 'Veille' };
    expect(leftovers(p)).toHaveLength(list.length - 1);
    expect(texts(p)).not.toContain('Veille : −3 fatigue');
  });

  it('names the elements a text still speaks of, once they leave the sheet', () => {
    setGame({ ...newGame('Le Convoi'), player: SHIP() });
    const p = createPack();
    p.creationSheet.faces[0].blocks = [
      createBlock('paragraph', { text: text('Allume une torche, puis prends 2 PV et 8 or. Or, la force du vent tombe : la coque tient.') }),
      createBlock('paragraph', { text: text('Coche une case de Force.') }),
    ];
    const missing = leftovers(p).filter((l) => l.place === 'creation').slice(0, 2).map((l) => l.missing);
    expect(missing).toEqual([['torche', 'PV', 'or'], ['Force']]);
    expect(leftovers(p).find((l) => l.place === 'words')).toMatchObject({ text: '0 PV : encart', missing: ['PV'] });
  });

  it('works for a universe made before: its texts are not said to be copied', () => {
    const game = newGame('Ancien');
    delete game.universe.origin;
    game.player = game.player.filter((e) => e.id !== 'game:torches');
    setGame(game);
    const list = leftovers(createPack());
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((l) => !l.same)).toBe(true);
    expect(list.some((l) => l.missing.includes('torche'))).toBe(true);
  });

  it('lists an element the flap does not show', () => {
    const game = blankGame('Vide');
    game.player = SHIP();
    game.characterFlap.faces[0].blocks = [SHIP_FLAP()[0]];
    game.universe.words.defeat = 'Coque à 0';
    setGame(game);
    expect(leftovers(createPack())).toMatchObject([{ element: 'game:tir', label: 'Tir' }]);
  });

  it('forgets what is kept as it is, until another problem appears; the file remembers it', () => {
    setGame(newGame('Le Convoi'));
    const p = keepAll(createPack());
    expect(leftovers(p)).toEqual([]);
    expect(parseGame(serializeGame({ ...getGame(), universe: p.data.universe })).universe).toEqual(p.data.universe);
    const without = { ...p, data: { ...p.data, player: p.data.player.filter((e) => e.id !== 'game:torches') } };
    const list = leftovers(without);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((l) => l.missing.length && !l.same)).toBe(true);
    // Rewritten, still with the word that was kept: it does not come back.
    const kept = keepAll(without);
    const universe = { ...kept.data.universe, kept: [...p.data.universe.kept!, ...kept.data.universe.kept!], nightRows: kept.data.universe.nightRows.map((r) => (r.action === 'Torche' ? { ...r, effect: 'rien' } : r)) };
    expect(leftovers({ ...kept, data: { ...kept.data, universe } })).toEqual([]);
  });

  it('is kept and undone from the editor, and stays out of the pack file', () => {
    enterUniverse(newGame('Le Convoi'));
    const [first] = leftovers(current());
    const n = leftovers(current()).length;
    actions.updateUniverse({ kept: first.keep }, `keep:${first.key}`);
    expect(leftovers(current())).toHaveLength(n - 1);
    actions.undo();
    expect(leftovers(current())).toHaveLength(n);
    const json = serialize(current());
    expect(json).not.toContain('"origin"');
    expect(json).not.toContain('"kept"');
    expect(parse(json).pack.data.universe.name).toBe('Le Convoi');
    expect(getState().history.present).toBe(current());
  });
});

describe('The sample page', () => {
  const read = (p: Pack) => {
    const { pack, page, cover } = samplePage(p.data.universe, p.data.player);
    const html = [page, cover].map((sheet) =>
      renderToString(
        <RenderContext.Provider value={{ numbers: new Map(), data: pack.data, nightRows: [], pack: packSheetOf(pack), resolveAsset: () => undefined }}>
          <Face sheet={sheet} faceIndex={0} />
        </RenderContext.Provider>,
      ),
    );
    return html.join('').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  };

  it('shows the words of the universe, and its first element that serves the tests', () => {
    setGame({ ...newGame('Le Convoi'), player: SHIP() });
    const p = createPack();
    Object.assign(p.data.universe.words, { day: 'Cycle', place: 'Quai', defeat: 'Coque à 0', test: 'Manœuvre', threshold: 'seuil', attack: 'Ta salve', enemyLife: 'Blindage', pack: 'Dossier' });
    const said = read(p);
    for (const w of ['Cycle 1', 'Coque à 0 ◆', 'Manœuvre Tir seuil 8', 'Ta salve', '2d6 + Tir', 'Blindage', 'Quai 4', 'Dossier 1', '3 cycles']) expect(said).toContain(w);
  });

  it('uses a sample name on an empty sheet, and belongs to no pack', () => {
    setGame(blankGame('Vide'));
    const p = createPack();
    const before = JSON.stringify(p);
    expect(read(p)).toContain('Test Bonus ND 8');
    expect(JSON.stringify(p)).toBe(before);
    expect(allSheets(p).some((s) => s.faces.some((f) => JSON.stringify(f).includes('Un ennemi')))).toBe(false);
  });
});
