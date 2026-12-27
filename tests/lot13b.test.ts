/** Lot 13b: the universes of the browser, their saves, imports that never replace unasked, a universe online by itself. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPack } from '../src/editor/actions';
import { loadCampaign } from '../src/editor/campaign';
import { openCampaign } from '../src/editor/fileActions';
import { exportAllGames, exportGame, importGame, loadSavedGame } from '../src/editor/game';
import type { OnlineProject } from '../src/editor/github';
import * as online from '../src/editor/online';
import { getState, pack, setState } from '../src/editor/store';
import { enterUniverse, isUntouched, keep, removeUniverse, store, type UniverseAnswer } from '../src/editor/universe';
import { fingerprint, isSaved, lastCopy, linkOf } from '../src/editor/universeSaves';
import { blankGame, defaultGame, forgetGame, gameOf, getGame, knownGames, newGame, parseGame, parseGames, serializeGame, serializeGames, setGame, type Game } from '../src/model/game';
import { createPack } from '../src/model/pack';
import { playerElement } from '../src/model/player';
import { FakeGitHub } from './fakeGitHub';

vi.hoisted(() => {
  (globalThis as { location?: unknown }).location = { href: 'http://localhost/' };
});

let hub: FakeGitHub;
let storage: Map<string, string>;
/** The files downloaded. */
let downloads: { name: string; blob: Blob }[];

function forgetAll(): void {
  setGame(defaultGame());
  for (const g of knownGames()) forgetGame(g.universe.id);
}

beforeEach(async () => {
  storage = new Map();
  downloads = [];
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  });
  vi.stubGlobal('confirm', vi.fn(() => true));
  let blob: Blob;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => ((blob = b as Blob), 'blob:x'));
  vi.stubGlobal('document', {
    createElement: () => ({
      download: '',
      click(this: { download: string }) {
        downloads.push({ name: this.download, blob });
      },
    }),
  });
  hub = new FakeGitHub();
  vi.stubGlobal('fetch', hub.fetch);
  forgetAll();
  loadPack(createPack(), new Map());
  setState({ online: undefined, universeQuestion: undefined });
  await online.connect('moi/mes-packs', 'good', 'open');
  online.closeDialog();
});

function ship(name = 'Le Convoi'): Game {
  const game = blankGame(name);
  game.player = [playerElement('gauge', 'Coque', { id: 'game:coque', start: 12, max: 12 })];
  return game;
}
const changed = (game: Game, day: string): Game => ({ ...game, universe: { ...game.universe, words: { ...game.universe.words, day } } });
const file = (json: string, name = 'jeu.json') => [new File([json], name)];
/** Answers the next question asked. */
async function answer(a: UniverseAnswer | undefined): Promise<void> {
  await vi.waitFor(() => expect(getState().universeQuestion).toBeDefined());
  getState().universeQuestion!.answer(a);
}
const names = () => knownGames().map((g) => g.universe.name);

describe('What tells two universes apart', () => {
  it('is what they say, not the ids of their blocks nor the order of their settings', () => {
    expect(fingerprint(defaultGame())).toBe(fingerprint(defaultGame()));
    expect(isUntouched(parseGame(serializeGame(defaultGame())))).toBe(true);
    const game = ship();
    expect(fingerprint(changed(game, 'Cycle'))).not.toBe(fingerprint(game));
    expect(fingerprint({ ...game, universe: Object.fromEntries(Object.entries(game.universe).reverse()) as unknown as Game['universe'] })).toBe(fingerprint(game));
  });
});

describe('« Tout exporter »', () => {
  it('gives back two universes unchanged in a new browser', async () => {
    const [a, b] = [ship(), newGame('La Troupe')];
    keep(a);
    keep(b);
    exportAllGames();
    expect(downloads[0].name).toBe('mes-univers.json');
    expect([a, b, getGame()].every(isSaved)).toBe(true);
    storage.clear();
    forgetAll();
    expect(names()).toEqual(['Creuxval']);
    await importGame([new File([downloads[0].blob], 'mes-univers.json')]);
    expect(getState().universeQuestion).toBeUndefined();
    expect(gameOf(a.universe)).toEqual(a);
    expect(gameOf(b.universe)).toEqual(b);
    expect(isSaved(a)).toBe(true);
    // Still there once the page is loaded again.
    forgetAll();
    loadSavedGame();
    expect(gameOf(a.universe)).toEqual(a);
  });

  it('reads one game file too, and refuses what is neither', () => {
    const a = ship();
    expect(parseGames(serializeGame(a))).toEqual([a]);
    expect(parseGames(serializeGames([a]))).toEqual([a]);
    expect(() => parseGames('{"kind":"editeur-journal/universes","version":99,"universes":[]}')).toThrow('plus récente');
    expect(() => parseGames('{}')).toThrow();
  });
});

describe('The save of a universe', () => {
  it('is known after an export, and out of date after a change', () => {
    const a = ship();
    keep(a);
    expect(isSaved(a)).toBe(false);
    exportGame(a);
    expect(downloads[0].name).toBe('jeu-le-convoi.json');
    expect(lastCopy(a.universe.id)).toMatchObject({ where: 'file', label: 'jeu-le-convoi.json' });
    expect(isSaved(a)).toBe(true);
    expect(isSaved(changed(a, 'Cycle'))).toBe(false);
    expect(serializeGame(a)).not.toContain('jeu-le-convoi');
  });

  it('is forgotten with it; the open universe cannot be', () => {
    const a = ship();
    keep(a);
    exportGame(a);
    removeUniverse(a.universe.id);
    expect(names()).toEqual(['Creuxval']);
    expect(lastCopy(a.universe.id)).toBeUndefined();
    enterUniverse(a);
    removeUniverse(a.universe.id);
    expect(names()).toContain('Le Convoi');
  });
});

describe('Importing a universe this browser already has', () => {
  it('asks nothing when it is the same, or when Creuxval was never touched', async () => {
    const a = ship();
    keep(a);
    vi.stubGlobal('confirm', () => false);
    await importGame(file(serializeGame(a)));
    const creuxval = changed(defaultGame(), 'Cycle');
    await importGame(file(serializeGame(creuxval)));
    expect(getState().universeQuestion).toBeUndefined();
    expect(getGame().universe.words.day).toBe('Cycle');
    expect(pack().data.universe.words.day).toBe('Cycle');
  });

  it.each<[UniverseAnswer | undefined, string, string[]]>([
    ['mine', 'Jour', ['Creuxval', 'Le Convoi']],
    ['theirs', 'Cycle', ['Creuxval', 'Le Convoi']],
    ['both', 'Jour', ['Creuxval', 'Le Convoi', 'Le Convoi (importé)']],
    [undefined, 'Jour', ['Creuxval', 'Le Convoi']],
  ])('does what the author answers: %s', async (a, day, left) => {
    const mine = ship();
    keep(mine);
    vi.stubGlobal('confirm', () => false);
    const done = importGame(file(serializeGame(changed(mine, 'Cycle'))));
    await answer(a);
    await done;
    expect(gameOf(mine.universe)!.universe.words.day).toBe(day);
    expect(names()).toEqual(left);
    if (a === 'both') expect(knownGames().find((g) => g.universe.name.includes('importé'))!.universe.words.day).toBe('Cycle');
  });

  it('asks for each one that differs in a file of several', async () => {
    const [a, b] = [ship('A'), ship('B')];
    keep(a);
    keep(b);
    const done = importGame(file(serializeGames([changed(a, 'Cycle'), changed(b, 'Quart'), ship('C')])));
    await answer('mine');
    await answer('theirs');
    await done;
    expect([a, b].map((g) => gameOf(g.universe)!.universe.words.day)).toEqual(['Jour', 'Quart']);
    expect(names()).toContain('C');
    expect(getState().notice?.text).toContain('2 univers importés sur 3');
  });
});

describe('Opening a campaign whose universe differs from the browser’s', () => {
  const campaign = (game: Game) => ({ title: 'La route', packs: [{ dir: 'a', pack: createPack(), assets: new Map() }], game });
  const source = { where: 'folder', label: 'La route' } as const;

  it('uses its own, and keeps a version saved nowhere else if the author wants it', async () => {
    const mine = ship();
    store(mine);
    const done = openCampaign(campaign(changed(mine, 'Cycle')), source);
    await answer('both');
    expect(await done).toBe(true);
    expect(getGame().universe).toMatchObject({ id: mine.universe.id, words: { day: 'Cycle' } });
    expect(knownGames().find((g) => g.universe.name === 'Le Convoi (copie du navigateur)')!.universe.words.day).toBe('Jour');
    expect(isSaved(getGame())).toBe(true);
  });

  it('changes nothing when the author gives up', async () => {
    const mine = ship();
    enterUniverse(mine);
    const open = pack();
    const done = openCampaign(campaign(changed(mine, 'Cycle')), source);
    await answer(undefined);
    expect(await done).toBe(false);
    expect(getGame().universe.words.day).toBe('Jour');
    expect(pack()).toBe(open);
  });

  it('only says so when the browser’s version is saved elsewhere', async () => {
    const mine = ship();
    store(mine);
    exportGame(mine);
    expect(await openCampaign(campaign(changed(mine, 'Cycle')), source)).toBe(true);
    expect(getState().notice?.text).toContain('la campagne utilise le sien');
  });
});

describe('A universe online by itself', () => {
  const list = async () => {
    await online.openOnline();
    return (getState().online as { projects: OnlineProject[] }).projects;
  };
  const save = async (game: Game, dir = 'Univers Convoi') => {
    await online.saveUniverseOnline(game.universe.id);
    expect(getState().online).toMatchObject({ kind: 'name', universe: game.universe.id });
    await online.saveAs(dir, game.universe.id);
  };

  it('is saved without any pack, and opened again unchanged in another browser', async () => {
    const a = ship();
    keep(a);
    await save(a);
    expect([...hub.files().keys()].sort()).toEqual(['README.md', 'Univers Convoi/jeu.json']);
    expect(getState().remote).toBeUndefined();
    expect(lastCopy(a.universe.id)).toMatchObject({ where: 'online', label: 'Univers Convoi' });
    const settings = storage.get('editeur-journal/github')!;
    storage.clear();
    storage.set('editeur-journal/github', settings);
    forgetAll();
    const open = pack();
    const [project] = await list();
    expect(project).toEqual({ kind: 'universe', dir: 'Univers Convoi', packs: [] });
    await online.openProject(project);
    expect(gameOf(a.universe)).toEqual(a);
    expect(pack()).toBe(open);
    expect(getState()).toMatchObject({ page: 'universes', online: undefined });
    expect(isSaved(a)).toBe(true);
    // From there, it is saved in the same folder.
    keep(changed(a, 'Cycle'));
    await online.saveUniverseOnline(a.universe.id);
    expect(getState().online).toBeUndefined();
    expect(parseGame(hub.text('Univers Convoi/jeu.json')!).universe.words.day).toBe('Cycle');
  });

  it('connects first when needed, then saves the universe', async () => {
    const a = ship();
    keep(a);
    online.disconnect();
    await online.saveUniverseOnline(a.universe.id);
    expect(getState().online).toMatchObject({ kind: 'connect', universe: a.universe.id });
    await online.connect('moi/mes-packs', 'good', 'save', a.universe.id);
    expect(getState().online).toMatchObject({ kind: 'name', name: 'Univers Le Convoi', universe: a.universe.id });
  });

  it('reports a change made elsewhere; the author reloads it, or saves a copy', async () => {
    const a = ship();
    keep(a);
    await save(a);
    hub.push({ 'Univers Convoi/jeu.json': serializeGame(changed(a, 'Quart')) });
    keep(changed(a, 'Cycle'));
    await online.saveUniverseOnline(a.universe.id);
    expect(getState().online).toMatchObject({ kind: 'conflict', universe: a.universe.id, gone: false });
    expect(parseGame(hub.text('Univers Convoi/jeu.json')!).universe.words.day).toBe('Quart');
    online.askName(true, a.universe.id);
    expect(getState().online).toMatchObject({ kind: 'name', name: 'Univers Convoi-copie' });
    await online.reloadUniverse(a.universe.id);
    expect(gameOf(a.universe)!.universe.words.day).toBe('Quart');
    await online.saveUniverseOnline(a.universe.id);
    expect(getState().online).toBeUndefined();
  });

  it('is not mixed up with that of a campaign: the editor says when they differ', async () => {
    const a = ship();
    enterUniverse(a);
    await save(a);
    enterUniverse(changed(a, 'Cycle'));
    loadCampaign('La route', [{ dir: 'a', pack: createPack(), assets: new Map() }]);
    await online.saveOnline();
    await online.saveAs('La route');
    expect(getState().notice?.text).toContain("n'est plus le même");
    expect(isSaved(getGame())).toBe(true);
    expect(linkOf(a.universe.id)!.mark).not.toBe(lastCopy(a.universe.id)!.mark);
    const projects = await list();
    expect(projects.map((p) => p.kind).sort()).toEqual(['campaign', 'universe']);
    await online.openProject(projects.find((p) => p.kind === 'campaign')!);
    expect(getState().notice?.text).toContain('Univers Convoi');
    expect(getGame().universe.words.day).toBe('Cycle');
    expect(parseGame(hub.text('Univers Convoi/jeu.json')!).universe.words.day).toBe('Jour');
  });

  it('keeps the token out of what is saved', async () => {
    const a = ship();
    keep(a);
    await save(a);
    expect(hub.text('Univers Convoi/jeu.json')).not.toContain('good');
    expect(storage.get('editeur-journal/universe-saves')).not.toContain('good');
  });
});
