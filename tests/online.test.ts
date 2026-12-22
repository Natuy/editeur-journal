import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPack } from '../src/editor/actions';
import { makeAsset } from '../src/editor/assets';
import { loadCampaign, removeCampaignPack } from '../src/editor/campaign';
import { exportFile, save } from '../src/editor/fileActions';
import { listProjects, parseRepo, readSettings } from '../src/editor/github';
import * as online from '../src/editor/online';
import { anyDirty, campaignEntries, getState, pack, setState } from '../src/editor/store';
import { parse, serialize, usedImages } from '../src/model/file';
import { getGame, serializeGame } from '../src/model/game';
import { examplePack } from '../src/samples/creuxval/pack';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { FakeGitHub } from './fakeGitHub';

// The web exporter reads the page's address when it is loaded.
vi.hoisted(() => {
  (globalThis as { location?: unknown }).location = { href: 'http://localhost/' };
});

let hub: FakeGitHub;
let storage: Map<string, string>;

beforeEach(async () => {
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  });
  vi.stubGlobal('confirm', vi.fn(() => true));
  hub = new FakeGitHub();
  vi.stubGlobal('fetch', hub.fetch);
  loadPack(examplePack(), await images());
  setState({ online: undefined });
});

const IMAGE = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const images = async () =>
  new Map(await Promise.all(usedImages(examplePack()).map(async (p) => [p, await makeAsset(new Blob([`${IMAGE}<!--${p}-->`], { type: 'image/svg+xml' }), p)] as const)));

const signIn = async () => {
  await online.connect('moi/mes-packs', 'good', 'open');
  online.closeDialog();
};
const edit = (title: string) => setState((s) => ({ history: { ...s.history, present: { ...s.history.present, title } }, dirty: true }));
const dialog = () => getState().online;
const online1 = (dir = 'creuxval') => parse(hub.text(`${dir}/pack.json`)!).pack;

describe('connection', () => {
  it('reads the repository from a name or an address', () => {
    expect(parseRepo(' moi/mes-packs ')).toBe('moi/mes-packs');
    expect(parseRepo('https://github.com/moi/mes-packs.git')).toBe('moi/mes-packs');
    expect(parseRepo('mes-packs')).toBeUndefined();
  });

  it('asks to connect first, then goes on with what was asked', async () => {
    await online.openOnline();
    expect(dialog()).toMatchObject({ kind: 'connect', then: 'open' });
    await online.connect('https://github.com/moi/mes-packs', 'good', 'open');
    expect(dialog()).toMatchObject({ kind: 'list', projects: [] });
    expect(readSettings()).toEqual({ repo: 'moi/mes-packs', branch: 'main', token: 'good' });
  });

  it('keeps no token that GitHub refuses, nor for an empty or a refused public repository', async () => {
    await online.connect('moi/mes-packs', 'bad', 'open');
    expect(dialog()).toMatchObject({ kind: 'connect', error: expect.stringContaining('expiré') });
    hub.isPrivate = false;
    vi.stubGlobal('confirm', () => false);
    await online.connect('moi/mes-packs', 'good', 'open');
    expect(dialog()?.kind).toBe('connect');
    hub.head = '';
    await online.connect('moi/mes-packs', 'good', 'open');
    expect(dialog()).toMatchObject({ kind: 'connect', error: expect.stringContaining('README') });
    expect(readSettings()).toBeUndefined();
  });

  it('erases the token when disconnecting', async () => {
    await signIn();
    online.disconnect();
    expect([...storage.values()].join()).not.toContain('good');
  });

  it('asks for a new token when it expired, and keeps the work', async () => {
    await signIn();
    await online.saveAs('creuxval');
    edit('Modifié');
    hub.token = 'renewed';
    await save();
    expect(dialog()).toMatchObject({ kind: 'connect', then: 'save', error: expect.stringContaining('expiré') });
    expect(anyDirty()).toBe(true);
    await online.connect('moi/mes-packs', 'renewed', 'save');
    expect(dialog()).toBeUndefined();
    expect(online1().title).toBe('Modifié');
  });
});

describe('listing', () => {
  it('tells packs from campaigns', () => {
    const files = new Map(['README.md', 'seul/pack.json', 'seul/images/a.svg', 'route/jeu.json', 'route/a/pack.json', 'route/b/pack.json', 'autre/notes.txt'].map((p) => [p, 'x']));
    expect(listProjects({ files })).toEqual([
      { kind: 'campaign', dir: 'route', packs: ['a', 'b'] },
      { kind: 'pack', dir: 'seul', packs: [] },
    ]);
  });
});

describe('a pack online', () => {
  beforeEach(signIn);

  it('is saved in one commit, then opened identical, images included', async () => {
    await online.saveOnline();
    expect(dialog()).toMatchObject({ kind: 'name' });
    const before = hub.commits.size;
    await online.saveAs('creuxval');
    expect(hub.commits.size).toBe(before + 1);
    expect(anyDirty()).toBe(false);
    const saved = serialize(pack());
    const paths = usedImages(pack());
    expect(paths.length).toBeGreaterThan(0);
    expect(hub.text('README.md')).toBe('Mes packs');

    loadPack(salicornePack(), new Map());
    expect(getState().remote).toBeUndefined();
    await online.openOnline();
    await online.openProject({ kind: 'pack', dir: 'creuxval', packs: [] });
    expect(serialize(pack())).toBe(saved);
    for (const p of paths) expect(getState().assets.get(p)).toMatchObject({ svg: `${IMAGE}<!--${p}-->` });
    expect(getState().assets.get(paths[0])!.blob.type).toBe('image/svg+xml');
    expect(getState().remote).toMatchObject({ dir: 'creuxval' });
    expect(anyDirty()).toBe(false);
  });

  it('« Enregistrer » sends only what changed, and nothing when nothing did', async () => {
    await online.saveAs('creuxval');
    hub.calls = [];
    edit('Titre 2');
    await save();
    expect(hub.calls.filter((c) => c === `POST /repos/${hub.repo}/git/blobs`)).toHaveLength(1);
    expect(online1().title).toBe('Titre 2');
    const head = hub.head;
    await save();
    expect(hub.head).toBe(head);
  });

  it('does not take the name of an existing folder', async () => {
    hub.push({ 'creuxval/pack.json': 'autre' });
    await online.saveAs('creuxval');
    expect(dialog()).toMatchObject({ kind: 'name', error: expect.stringContaining('existe déjà') });
    expect(hub.text('creuxval/pack.json')).toBe('autre');
    await online.saveAs('a/b');
    expect(dialog()).toMatchObject({ kind: 'name', error: expect.stringContaining('ne peut pas contenir') });
  });

  it('refuses to overwrite a change made elsewhere: copy or reload', async () => {
    await online.saveAs('creuxval');
    const elsewhere = serialize({ ...pack(), title: 'Ailleurs' });
    hub.push({ 'creuxval/pack.json': elsewhere });
    edit('Ici');
    await save();
    expect(dialog()).toEqual({ kind: 'conflict', dir: 'creuxval', gone: false });
    expect(online1().title).toBe('Ailleurs');
    expect(anyDirty()).toBe(true);

    online.askName(true);
    await online.saveAs((dialog() as { name: string }).name);
    expect(online1('creuxval-copie').title).toBe('Ici');
    expect(online1().title).toBe('Ailleurs');

    await online.openOnline();
    await online.openProject({ kind: 'pack', dir: 'creuxval', packs: [] });
    hub.push({ 'creuxval/pack.json': serialize({ ...pack(), title: 'Encore ailleurs' }) });
    edit('Ici');
    await save();
    await online.reloadOnline();
    expect(pack().title).toBe('Encore ailleurs');
    edit('Suite');
    await save();
    expect(online1().title).toBe('Suite');
  });

  it('reports a folder deleted online', async () => {
    await online.saveAs('creuxval');
    hub.push(Object.fromEntries([...hub.files().keys()].filter((p) => p.startsWith('creuxval/')).map((p) => [p, null])));
    edit('Ici');
    await save();
    expect(dialog()).toMatchObject({ kind: 'conflict', gone: true });
  });

  it('goes on top of a change to another folder, even made during the save', async () => {
    await online.saveAs('creuxval');
    hub.push({ 'autre/pack.json': '1' });
    edit('Ici');
    let once = false;
    hub.before = (method) => {
      if (method === 'PATCH' && !once) {
        once = true;
        hub.push({ 'autre/pack.json': '2' });
      }
    };
    await save();
    expect(dialog()).toBeUndefined();
    expect(online1().title).toBe('Ici');
    expect(hub.text('autre/pack.json')).toBe('2');
  });

  it('leaves the pack online whole when the connection is cut, and can save again', async () => {
    await online.saveAs('creuxval');
    edit('Ici');
    const head = hub.head;
    hub.before = (method, path) => {
      if (method === 'POST' && path.endsWith('/git/trees')) throw new TypeError('Failed to fetch');
    };
    await save();
    expect(hub.head).toBe(head);
    expect(getState().notice).toMatchObject({ kind: 'error', text: expect.stringContaining('injoignable') });
    expect(anyDirty()).toBe(true);
    hub.before = undefined;
    await save();
    expect(online1().title).toBe('Ici');
  });

  it('does not report as failed a save whose answer was lost', async () => {
    await online.saveAs('creuxval');
    edit('Ici');
    hub.after = (method) => {
      if (method === 'PATCH') throw new TypeError('Failed to fetch');
    };
    await save();
    expect(anyDirty()).toBe(false);
    hub.after = undefined;
    edit('Suite');
    await save();
    expect(online1().title).toBe('Suite');
  });

  it('keeps what was typed during the save as not saved', async () => {
    hub.before = (method) => {
      if (method === 'PATCH') edit('Tapé pendant');
    };
    await online.saveAs('creuxval');
    expect(anyDirty()).toBe(true);
    expect(pack().title).toBe('Tapé pendant');
  });

  it('never writes the token in the repository nor in an exported state', async () => {
    hub.token = 'github_pat_SECRET';
    await online.connect('moi/mes-packs', 'github_pat_SECRET', 'open');
    await online.saveAs('creuxval');
    expect([...hub.blobs.values()].some((b) => b.includes('SECRET'))).toBe(false);
    expect(JSON.stringify(getState())).not.toContain('SECRET');
  });
});

describe('a campaign online', () => {
  beforeEach(async () => {
    await signIn();
    loadCampaign('La route du sel', [
      { dir: 'creuxval', pack: examplePack(), assets: await images() },
      { dir: 'salicorne', pack: salicornePack(), assets: new Map() },
      { dir: 'gue-noir', pack: gueNoirPack(), assets: new Map() },
    ]);
  });

  it('is saved and opened with its game file and every pack', async () => {
    await online.saveOnline();
    expect(dialog()).toMatchObject({ kind: 'name', name: 'La route du sel' });
    await online.saveAs('La route du sel');
    expect(hub.text('La route du sel/jeu.json')).toBe(serializeGame(getGame()));
    loadPack(examplePack(), new Map());
    await online.openOnline();
    const list = dialog() as { projects: Parameters<typeof online.openProject>[0][] };
    expect(list.projects).toHaveLength(1);
    await online.openProject(list.projects[0]);
    expect(getState().campaign?.title).toBe('La route du sel');
    expect(campaignEntries().map((e) => e.dir)).toEqual(['creuxval', 'salicorne', 'gue-noir']);
    expect(getState().remote?.dir).toBe('La route du sel');
  });

  it('erases online the folder of a removed pack, and only that one', async () => {
    await online.saveAs('route');
    removeCampaignPack(2);
    await save();
    const paths = [...hub.files().keys()];
    expect(paths.some((p) => p.startsWith('route/gue-noir/'))).toBe(false);
    expect(paths).toContain('route/salicorne/pack.json');
    expect(getState().campaign?.removedDirs).toBeUndefined();
    expect(anyDirty()).toBe(false);
  });
});

describe('a download', () => {
  it('does not count as a save of a pack kept online', async () => {
    await signIn();
    await online.saveAs('creuxval');
    edit('Ici');
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { createElement: () => ({ click() {} }) });
    vi.stubGlobal(
      'FileReader',
      class {
        result = 'data:,';
        onload?: () => void;
        readAsDataURL() {
          this.onload?.();
        }
      },
    );
    await exportFile();
    vi.unstubAllGlobals();
    expect(getState().notice?.text).toContain('exporté');
    expect(anyDirty()).toBe(true);
  });
});
