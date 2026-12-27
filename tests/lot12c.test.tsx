/** Lot 12c: the rest of the universe (name, printed words, look, first night rows, choice at the creation of a pack). */
import { renderToString } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as actions from '../src/editor/actions';
import { addCampaignPack, showCampaignPack, startCampaign } from '../src/editor/campaign';
import { newPack, openExample } from '../src/editor/fileActions';
import { startGameSave } from '../src/editor/game';
import { campaignEntries, getState, pack as current } from '../src/editor/store';
import { enterUniverse } from '../src/editor/universe';
import { withoutFonts } from '../src/export/web';
import { proposeCombat } from '../src/model/balance';
import { runChecks } from '../src/model/checks';
import { parse, serialize } from '../src/model/file';
import { defaultGame, forgetGame, gameOf, getGame, keepGame, knownGames, newGame, parseGame, serializeGame, setGame, type Game } from '../src/model/game';
import { addLocation, allSheets, createBlock, createPack, createSheet, technicalSheetText } from '../src/model/pack';
import { playerElement } from '../src/model/player';
import { linkText, refIndex } from '../src/model/refs';
import { rich, testTag, text } from '../src/model/richtext';
import type { Block, Pack, Sheet } from '../src/model/types';
import { completeUniverse, contrast, CREUXVAL, defaultUniverse, FONTS, lookVars, ofPlace, poorContrasts, savedUniverse, toPlace, wordsOf } from '../src/model/universe';
import { RenderContext, packSheetOf } from '../src/render/context';
import { Face } from '../src/render/Face';
import { loadExample } from '../src/samples/creuxval';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';

/** The ship's game: its own sheet, words, colours, font and night. */
function shipGame(): Game {
  const game = newGame('Le Convoi', defaultGame());
  const { universe } = game;
  universe.id = 'convoi';
  Object.assign(universe.words, { day: 'Cycle', town: 'le port', place: 'Quai', placeSheet: 'la feuille du', defeat: 'Coque à 0 : encart', character: 'Vaisseau', test: 'Manœuvre', threshold: 'seuil', enemyLife: 'Blindage', attack: 'Ta salve', intent: 'Sa riposte' });
  universe.look.colors.paper = '#f4f7f9';
  universe.look.colors.cover = '#10222b';
  universe.look.font = 'barlow';
  universe.nightRows = [{ action: 'Réparations', status: 'optional', effect: '+1 de coque', quest: false }];
  game.player = [
    playerElement('gauge', 'Coque', { id: 'game:coque', words: 'coque, coque', start: 12, max: 12, atZero: 'defeat' }),
    playerElement('boxes', 'Tir', { id: 'game:tir', start: 2, test: true }),
  ];
  game.characterFlap.faces[0].blocks = [createBlock('counter', { resource: 'game:coque', label: '', max: 12, start: null }), createBlock('track', { track: 'game:tir', label: '' })];
  return game;
}

const facesOf = (p: Pack, sheet: Sheet) =>
  sheet.faces
    .map((_, i) =>
      renderToString(
        <RenderContext.Provider value={{ numbers: new Map(), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined }}>
          <Face sheet={sheet} faceIndex={i} />
        </RenderContext.Provider>,
      ),
    )
    .join('');
const read = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

/** « Le convoi », in its universe. */
function shipPack(): Pack {
  const p = createPack();
  p.sheets[0].faces[0].blocks = [
    createBlock('dayHeader', { day: 1, defeatSymbol: '◆' }),
    {
      ...createBlock('step', { title: 'La corvette' }),
      children: [
        createBlock('paragraph', { text: rich(testTag('game:tir', 8), '.') }),
        createBlock('enemy', { name: 'La corvette', hp: 6, attack: text('2d6 + Tir ≥ 7 inflige 2 dégâts.'), intents: [{ range: '1–6', text: text('Tu perds 1 de coque et elle regagne 2 Blindage.') }] }),
      ],
    } as Block,
    createBlock('endBanner'),
    createBlock('nightList'),
  ];
  return p;
}

vi.stubGlobal('confirm', () => true);
beforeEach(() => setGame(defaultGame()));
afterEach(() => {
  setGame(defaultGame());
  for (const g of knownGames()) forgetGame(g.universe.id);
});

describe('The sample packs', () => {
  it('belong to Creuxval: no trace of a universe in their files, no style on their faces', async () => {
    const packs = [(await loadExample()).pack, salicornePack(), gueNoirPack(), varletPack()];
    expect(packs).toHaveLength(4);
    for (const p of packs) {
      expect(p.data.universe).toEqual(defaultUniverse());
      expect(serialize(p)).not.toContain('"universe"');
      for (const sheet of allSheets(p)) expect(facesOf(p, sheet)).not.toMatch(/<article[^>]*style=/);
    }
  });

  it('open with their own words and look while another universe is the current one', async () => {
    const json = serialize((await loadExample()).pack);
    setGame(shipGame());
    const p = parse(json).pack;
    expect(p.data.universe).toEqual(defaultUniverse());
    expect(p.characterFlap).toEqual(gameOf(undefined)!.characterFlap);
    expect(p.data.player.some((e) => e.id === 'game:coque')).toBe(false);
  });
});

describe('A ship pack', () => {
  it('prints the words of its universe', () => {
    setGame(shipGame());
    const p = shipPack();
    const page = read(facesOf(p, p.sheets[0]));
    for (const said of ['Cycle 1', 'Coque à 0 : encart ◆', 'Manœuvre Tir seuil 8', 'Blindage', 'Ta salve :', 'Sa riposte', 'Réparations']) expect(page).toContain(said);
    for (const other of ['Jour 1', '0 PV', 'ND 8', 'PV ', 'Ton attaque', 'Son intention', 'fatigue']) expect(page).not.toContain(other);
    expect(read(facesOf(p, p.characterFlap))).toMatch(/^Vaisseau/);
    expect(technicalSheetText(p)).toMatch(/^1 cycle · /);
  });

  it('prints them in a hub and on a return sheet, with the right small words', () => {
    setGame(shipGame());
    const hub = addLocation(createPack('hub')).pack;
    const place = hub.sheets.find((s) => s.role === 'location')!;
    place.faces[0].blocks = [createBlock('locationHeader')];
    expect(read(facesOf(hub, place))).toContain('Quai 1 · première visite');
    expect(read(facesOf(hub, hub.folder))).toContain('État du port');
    const back = createSheet('single', 'return');
    back.faces[0].blocks = [createBlock('dayHeader', { day: 2, defeatSymbol: '' })];
    expect(read(facesOf({ ...hub, sheets: [back] }, back))).toContain('Retour au port · 2 cycles');
    expect([toPlace('la ville'), ofPlace('la ville'), toPlace('les quais'), ofPlace('les quais')]).toEqual(['à la ville', 'de la ville', 'aux quais', 'des quais']);
  });

  it('has its colours and font on every face, over the charter', () => {
    setGame(shipGame());
    const p = shipPack();
    expect(lookVars(p.data)).toEqual({ '--paper': '#f4f7f9', '--cover': '#10222b', '--font-text': "'Barlow'", '--font-title': "'Barlow Condensed'" });
    for (const sheet of allSheets(p)) expect(facesOf(p, sheet)).toMatch(/<article[^>]*style="[^"]*--paper: ?#f4f7f9/);
  });

  it('starts with the night of its universe; a pack already made keeps its own', () => {
    setGame(shipGame());
    const p = shipPack();
    expect(p.nightRows).toEqual(getGame().universe.nightRows);
    getGame().universe.nightRows[0].action = 'Quart';
    expect(p.nightRows[0].action).toBe('Réparations');
    expect(parse(serialize(p)).pack.nightRows[0].action).toBe('Réparations');
  });

  it('passes the checks, and its texts are read with its words', () => {
    setGame(shipGame());
    const p = shipPack();
    expect(runChecks(p).filter((i) => i.message.includes('univers'))).toEqual([]);
    const enemy = p.sheets[0].faces[0].blocks[1].children![1] as Extract<Block, { type: 'enemy' }>;
    expect(proposeCombat(enemy, p.data).intents[0].effect).toMatchObject({ damage: 1, heal: 2 });
    const id = p.sheets[0].faces[0].blocks[0].id;
    expect(linkText('Au cycle 1, puis au jour 1.', refIndex(p))).toBe(`Au cycle {jour:${id}}, puis au jour {jour:${id}}.`);
  });
});

describe('Files', () => {
  it('a pack names its universe, with the words and look that differ', () => {
    const game = shipGame();
    setGame(game);
    const json = serialize(shipPack());
    expect(JSON.parse(json).pack.data.universe).toEqual(savedUniverse(game.universe));
    expect(JSON.parse(json).pack.data.universe.nightRows).toBeUndefined();
    setGame(defaultGame());
    expect(parse(json).pack.data.universe.words.day).toBe('Cycle');
    // Its game known, the pack follows it.
    const later = structuredClone(game);
    later.universe.words.day = 'Quart';
    keepGame(later);
    expect(parse(json).pack.data.universe.words.day).toBe('Quart');
    expect(parse(json).pack.characterFlap).toEqual(later.characterFlap);
  });

  it('a pack whose universe is unknown keeps its words, and the checks ask for the game file', () => {
    setGame(shipGame());
    const json = serialize(shipPack());
    setGame(defaultGame());
    forgetGame('convoi');
    const p = parse(json).pack;
    expect(wordsOf(p.data).day).toBe('Cycle');
    expect(runChecks(p).some((i) => i.level === 'warning' && i.message.includes("l'univers « Le Convoi »"))).toBe(true);
  });

  it('a game file keeps the universe; an older one is Creuxval', () => {
    const game = shipGame();
    expect(parseGame(serializeGame(game))).toEqual(game);
    const old = JSON.parse(serializeGame(defaultGame()));
    old.version = 3;
    delete old.game.universe;
    expect(parseGame(JSON.stringify(old)).universe).toEqual(defaultUniverse());
  });

  it('reads a damaged universe without letting anything else in the pages', () => {
    const u = completeUniverse({ id: 'x', name: 3, words: { day: 4, town: 'le port' }, look: { colors: { paper: 'red;x', ink: '#000000' }, font: 'toString' }, nightRows: 'no' });
    expect(u).toEqual({ ...defaultUniverse(), id: 'x', words: { ...defaultUniverse().words, town: 'le port' }, look: { colors: { ...defaultUniverse().look.colors, ink: '#000000' }, font: 'alegreya' } });
  });

  it('an emptied word falls back to the usual one', () => {
    const universe = defaultUniverse();
    universe.words.day = ' ';
    expect(wordsOf({ universe }).day).toBe('Jour');
  });

  it('the web export leaves out the fonts it does not use', () => {
    const rule = (f: string) => `@font-face{font-family:${f};src:url(data:font/woff2;base64,AA==)}`;
    const css = ['Alegreya Sans', FONTS.barlow.text, FONTS.barlow.title].map(rule).join('') + '.face{color:red}';
    expect(withoutFonts(css)).toBe(`${rule('Alegreya Sans')}.face{color:red}`);
    expect(withoutFonts(css, 'barlow')).toBe(css);
  });
});

describe('Colours', () => {
  it('Creuxval reads well; a pale text is reported', () => {
    expect(poorContrasts(defaultUniverse().look)).toEqual([]);
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    const { look } = defaultUniverse();
    look.colors.mute = '#cccccc';
    expect(poorContrasts(look)).toEqual(['Texte discret sur Papier', 'Texte discret sur Autres faces']);
  });
});

describe('In the editor', () => {
  it('a new pack is made in the universe chosen, or in a new one; each opened pack brings its own back', async () => {
    startGameSave();
    keepGame(shipGame());
    newPack('linear', 'convoi');
    expect(getGame().universe.id).toBe('convoi');
    expect(current().data.universe.name).toBe('Le Convoi');
    expect(current().nightRows[0].action).toBe('Réparations');

    actions.updateUniverse({ name: 'Convoi 7' }, 'name');
    expect(gameOf({ id: 'convoi' })!.universe.name).toBe('Convoi 7');
    actions.undo();
    expect(getGame().universe.name).toBe('Le Convoi');

    await openExample();
    expect(getGame().universe.id).toBe(CREUXVAL);
    expect(current().data.universe).toEqual(defaultUniverse());
    expect(gameOf({ id: 'convoi' })!.universe.name).toBe('Le Convoi');

    newPack('linear', CREUXVAL, 'Désert');
    const { universe } = current().data;
    expect(universe.name).toBe('Désert');
    expect([CREUXVAL, 'convoi']).not.toContain(universe.id);
    expect(gameOf(undefined)!.universe.name).toBe('Creuxval');
  });

  it('changing universe is undone, and a campaign has only one', () => {
    newPack('linear', CREUXVAL);
    const before = current().characterFlap;
    enterUniverse(shipGame());
    expect(current().data.universe.id).toBe('convoi');
    actions.undo();
    expect(getGame().universe.id).toBe(CREUXVAL);
    expect(current().characterFlap).toEqual(before);
    expect(gameOf({ id: 'convoi' })!.characterFlap).toEqual(expect.objectContaining({ role: 'characterFlap' }));
    expect(gameOf({ id: 'convoi' })!.player[0].id).toBe('game:coque');

    startCampaign();
    addCampaignPack();
    enterUniverse(gameOf({ id: 'convoi' })!);
    expect(campaignEntries(getState()).map((e) => [e.history.present.data.universe.id, getState().campaign!.entries.length])).toEqual([['convoi', 2], ['convoi', 2]]);
    actions.undo();
    expect(campaignEntries(getState()).map((e) => e.history.present.data.universe.id)).toEqual([CREUXVAL, CREUXVAL]);
    showCampaignPack(0);
    actions.updateUniverse({ words: { ...current().data.universe.words, day: 'Cycle' } }, 'word:day');
    expect(campaignEntries(getState()).map((e) => e.history.present.data.universe.words.day)).toEqual(['Cycle', 'Cycle']);
  });
});
