import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { campaignIndex, crossKey, findCrossResource, refreshCrossRefs, sharedResources, type CampaignIndex } from '../src/model/campaign';
import { runChecks } from '../src/model/checks';
import { effectTargetName, effectTargets } from '../src/model/data';
import { FILE_VERSION, parse, serialize } from '../src/model/file';
import { allSheets, createBlock, createPack, stepNumbers } from '../src/model/pack';
import { crossKeyword, resolveInline, rich } from '../src/model/richtext';
import type { Inline, Pack, Sheet } from '../src/model/types';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { CREUXVAL, salicornePack } from '../src/samples/campaign/salicorne';
import packJson from '../src/samples/creuxval/pack.json?raw';
import { examplePack } from '../src/samples/creuxval/pack';

const render = (p: Pack, sheet: Sheet, i: number, campaign?: CampaignIndex, markRefs = false) =>
  renderToString(
    <RenderContext.Provider
      value={{ numbers: stepNumbers(p), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined, campaign, markRefs }}
    >
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );
const plain = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '');
const allFaces = (p: Pack, campaign?: CampaignIndex) => allSheets(p).flatMap((s) => s.faces.map((_, i) => render(p, s, i, campaign)));

/** The example campaign: Creuxval, then the hub of Salicorne. */
function campaign() {
  const creuxval = examplePack();
  const salicorne = salicornePack();
  return { creuxval, salicorne, index: campaignIndex('La route du sel', [creuxval, salicorne]) };
}

/** The arrival of Salicorne: the sheet of the event of day 1. */
const arrivalOf = (p: Pack) => p.sheets.find((s) => s.role === 'event' && s.item === 'sa-ea')!;

const echoOf = (p: Pack, outcome: string) => {
  let found: Extract<Inline, { type: 'echoRef' }> | undefined;
  JSON.stringify(p.sheets, (_, v) => {
    if (v?.type === 'echoRef' && v.outcome === outcome) found = v;
    return v;
  });
  return found!;
};

describe('schema version and migration', () => {
  it('migrates a format 3 pack to the current format once, and reports it', () => {
    expect(FILE_VERSION).toBe(5);
    const first = parse(packJson);
    expect(JSON.parse(packJson).version).toBe(3);
    expect(first.migratedFrom).toBe(3);
    expect(first.pack.shortTitle).toBe('');
    expect(first.pack.links).toEqual({ hub: null });
    expect(first.pack.freeOrder).toBe('');
    expect(first.pack.id).toBe('creuxval');
    const again = parse(serialize(first.pack));
    expect(again.migratedFrom).toBeUndefined();
    expect(JSON.parse(serialize(first.pack)).version).toBe(5);
  });

  it('adds only the new fields to Creuxval, empty', () => {
    const original = JSON.parse(packJson).pack;
    const saved = JSON.parse(serialize(parse(packJson).pack)).pack;
    // « format » was already completed when opened, before lot 6.
    expect(Object.keys(saved).filter((k) => !(k in original)).sort()).toEqual(['format', 'freeOrder', 'links', 'setting', 'shortTitle', 'type']);
    expect(saved.type).toBe('linear');
    expect(saved).toMatchObject({ shortTitle: '', links: { hub: null }, freeOrder: '' });
    expect(saved.data.resources.every((r: { shared?: boolean }) => !r.shared)).toBe(true);
  });

  it('renders Creuxval exactly as before, alone or in a campaign', () => {
    const { creuxval, index } = campaign();
    const before = allFaces(creuxval);
    expect(allFaces(parse(serialize(creuxval)).pack)).toEqual(before);
    expect(allFaces(creuxval, index)).toEqual(before);
    expect(before.join('')).not.toContain('Ordre libre');
  });

  it('completes a hand-written format 4 file', () => {
    const file = JSON.parse(serialize(createPack()));
    delete file.pack.links;
    delete file.pack.shortTitle;
    const p = parse(JSON.stringify(file)).pack;
    expect(p.links).toEqual({ hub: null });
    expect(p.shortTitle).toBe('');
  });
});

describe('references between packs', () => {
  it('shows « Creuxval : méfiant (Le chant sous Creuxval) » as a verified reference from the hub', () => {
    const { salicorne, index } = campaign();
    const ref = echoOf(salicorne, 'méfiant');
    expect(ref.packId).toBe(CREUXVAL.id);
    expect(resolveInline(ref, { data: salicorne.data, numbers: new Map(), campaign: index })).toEqual({
      cls: 'echo-ref',
      text: 'Creuxval : méfiant (Le chant sous Creuxval)',
      strong: 'Creuxval : méfiant'.length,
    });
    const html = render(salicorne, arrivalOf(salicorne), 0, index, true);
    expect(html).toContain('<b>Creuxval : méfiant</b> (Le chant sous Creuxval)');
    expect(html).not.toContain('data-missing');
    const issues = runChecks(salicorne, new Map(), index);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    // The expeditions of lots 9 and 10 are not in the example campaign yet.
    expect(issues.filter((i) => i.where.includes('dépendances')).map((i) => i.message)).toEqual([
      "L'expédition « Les otages du Gué-Noir » est absente de la campagne.",
      "L'expédition « La crypte des Varlet » est absente de la campagne.",
    ]);
  });

  it('marks the references as « pack absent » when the hub is opened alone, without blocking', () => {
    const { salicorne } = campaign();
    const html = render(salicorne, arrivalOf(salicorne), 0, undefined, true);
    // Same printed text, kept in the reference; marked for the editor only.
    expect(plain(html)).toContain('Creuxval : méfiant (Le chant sous Creuxval)');
    expect(html).toContain('data-missing="pack"');
    expect(render(salicorne, arrivalOf(salicorne), 0)).not.toContain('data-missing');
    const issues = runChecks(salicorne);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(issues.map((i) => i.message)).toContain("Le renvoi d'écho « Creuxval : méfiant » renvoie à un pack absent : ouvre la campagne pour le vérifier.");
    expect(issues.map((i) => i.message)).toContain('Un effet renvoie à un pack absent : ouvre la campagne pour le vérifier.');
  });

  it('reports a target the other pack no longer declares as an error', () => {
    const { creuxval, salicorne } = campaign();
    const echo = creuxval.data.echoes.find((e) => e.id === CREUXVAL.village)!;
    echo.outcomes = ['ami', 'indifférent'];
    const issues = runChecks(salicorne, new Map(), campaignIndex('c', [creuxval, salicorne]));
    expect(issues.filter((i) => i.level === 'error').map((i) => i.message).sort()).toEqual([
      "Le renvoi d'écho « Creuxval : méfiant » vise un élément qui n'existe plus dans « Le chant sous Creuxval ».",
      "Un effet vise un élément qui n'existe plus dans « Le chant sous Creuxval ».",
    ]);
  });

  it('follows a rename in the other pack, and brings the stored names up to date', () => {
    const { creuxval, salicorne } = campaign();
    creuxval.title = 'Le chant de Creuxval';
    creuxval.data.echoes.find((e) => e.id === CREUXVAL.village)!.subject = 'Le village';
    const index = campaignIndex('c', [creuxval, salicorne]);
    expect(plain(render(salicorne, arrivalOf(salicorne), 0, index))).toContain('Le village : méfiant (Le chant de Creuxval)');
    const refreshed = refreshCrossRefs(salicorne, index);
    expect(echoOf(refreshed, 'méfiant')).toMatchObject({ subject: 'Le village', pack: 'Le chant de Creuxval' });
    // Opened alone afterwards, the hub shows the new names.
    expect(plain(render(refreshed, arrivalOf(refreshed), 0))).toContain('Le village : méfiant (Le chant de Creuxval)');
    expect(refreshCrossRefs(refreshed, index)).toBe(refreshed);
  });

  it('shows a keyword of another pack with its short title: « Contact au port (Salicorne) »', () => {
    const { salicorne, index } = campaign();
    const kw = crossKeyword('Contact au port', { kind: 'landmark', id: 'sa-contact-port', pack: salicorne.id }, 'Salicorne');
    expect(resolveInline(kw as Extract<Inline, { type: 'keyword' }>, { data: createPack().data, numbers: new Map(), campaign: index })).toEqual({
      cls: 'cross-ref',
      text: 'Contact au port (Salicorne)',
      strong: 'Contact au port'.length,
    });
    expect(resolveInline(kw as Extract<Inline, { type: 'keyword' }>, { data: createPack().data, numbers: new Map() })).toMatchObject({
      text: 'Contact au port (Salicorne)',
      missing: 'pack',
    });
  });

  it('offers the elements of the other packs as effect targets, named with their pack', () => {
    const { creuxval, salicorne, index } = campaign();
    const names = effectTargets(creuxval, index).filter((t) => t.pack).map((t) => t.name);
    expect(names).toContain('Contact au port (Salicorne)');
    expect(names).toContain('Sel béni (poignées) (Salicorne)');
    expect(names).not.toContain('Huile de lanterne (Salicorne)');
    expect(names).toContain('Le Guet : estime (Salicorne, la cité du sel)');
    const target = { kind: 'echo' as const, id: CREUXVAL.village, outcome: 'méfiant', pack: CREUXVAL.id };
    expect(effectTargetName(salicorne, target, index)).toBe('Creuxval : méfiant (Le chant sous Creuxval)');
    expect(effectTargetName(salicorne, target)).toBe("Écho d'un pack absent");
  });
});

describe('dependencies, shared resources and « ordre libre »', () => {
  function expedition(hub: Pack): Pack {
    const p = createPack();
    p.id = 'gue-noir';
    p.title = 'Les otages du Gué-Noir';
    p.links = { hub: { pack: hub.id, title: hub.title } };
    return p;
  }

  it('checks that a hub and its expedition declare each other', () => {
    const { salicorne } = campaign();
    salicorne.data.expeditions = [];
    const gn = expedition(salicorne);
    const where = (p: Pack, index: CampaignIndex) => runChecks(p, new Map(), index).filter((i) => i.where === 'Fiche du pack · dépendances').map((i) => i.message);
    expect(where(gn, campaignIndex('c', [salicorne, gn]))).toEqual(['Ce pack part du hub « Salicorne, la cité du sel », qui ne le déclare pas parmi ses expéditions.']);
    salicorne.data.expeditions = [{ id: 'x', pack: gn.id, title: gn.title, day: 2, reward: '' }];
    const index = campaignIndex('c', [salicorne, gn]);
    expect(where(gn, index)).toEqual([]);
    // Lot 10: a linked expedition without a return sheet is reported on the hub.
    expect(where(salicorne, index)).toEqual(["L'expédition « Les otages du Gué-Noir » n'a pas de feuille de retour."]);
    expect(runChecks(gn).map((i) => i.message)).toContain('Le hub « Salicorne, la cité du sel » est absent : ouvre la campagne pour le vérifier.');
  });

  it('lets an expedition show a shared resource of its hub, with the same value', () => {
    const { salicorne } = campaign();
    const gn = expedition(salicorne);
    const index = campaignIndex('c', [salicorne, gn]);
    expect(sharedResources(index, gn).map((x) => x.resource.name)).toEqual(['Sel béni (poignées)']);
    expect(sharedResources(index, salicorne)).toEqual([]);
    const key = crossKey(salicorne.id, 'sa-sel-beni');
    expect(findCrossResource(index, key)?.name).toBe('Sel béni (poignées)');
    gn.questFlap.faces[0].blocks = [createBlock('counter', { resource: key, label: '', start: null, max: null })];
    expect(plain(render(gn, gn.questFlap, 0, index))).toContain('Sel béni (poignées)');
    expect(runChecks(gn, new Map(), index).filter((i) => i.message.includes('compteur'))).toEqual([]);
    salicorne.data.resources[0].shared = false;
    expect(runChecks(gn, new Map(), campaignIndex('c', [salicorne, gn])).map((i) => i.message)).toContain(
      "Le compteur vise un élément qui n'existe plus dans « Salicorne, la cité du sel ».",
    );
  });

  it('prints the « ordre libre » on the defeat face and in the enemies that ask for it', () => {
    const p = createPack();
    p.freeOrder = 'si tu as déjà fini une expédition depuis Salicorne, chaque ennemi a +2 PV.';
    expect(plain(render(p, p.folder, 1))).toContain('Ordre libre : si tu as déjà fini une expédition depuis Salicorne, chaque ennemi a +2 PV.');
    const enemy = createBlock('enemy', { freeOrder: true });
    const other = createBlock('enemy', {});
    p.sheets[0].faces[0].blocks = [enemy, other];
    const html = plain(render(p, p.sheets[0], 0));
    expect(html.match(/Ordre libre/g)).toHaveLength(1);
    p.freeOrder = '';
    expect(plain(render(p, p.folder, 1))).not.toContain('Ordre libre');
  });

  it('keeps the rich text format: a cross keyword is written in rich text like any inline component', () => {
    expect(rich('Avec ', crossKeyword('Contact au port', { kind: 'landmark', id: 'x', pack: 'sa' }, 'Salicorne'), '.')).toHaveLength(3);
  });
});
