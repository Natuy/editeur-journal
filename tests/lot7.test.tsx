import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { campaignIndex } from '../src/model/campaign';
import { runChecks } from '../src/model/checks';
import { lockLabel } from '../src/model/data';
import { FILE_VERSION, parse, serialize } from '../src/model/file';
import {
  addLocation,
  createBlock,
  createPack,
  hubGroups,
  readingSheets,
  setPackType,
  sheetLabel,
  stepNumbers,
  technicalSheetText,
  campaignPackLabel,
} from '../src/model/pack';
import { checkFace, surfaceOf } from '../src/model/placement';
import type { Pack, Sheet } from '../src/model/types';
import { numberLabel, packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { salicornePack } from '../src/samples/campaign/salicorne';

const render = (p: Pack, sheet: Sheet, i: number) =>
  renderToString(
    <RenderContext.Provider value={{ numbers: stepNumbers(p), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined }}>
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );
const plain = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '');

describe('pack types', () => {
  it('starts a hub with its reference sheet, the arrival and a chemise de hub', () => {
    const hub = createPack('hub');
    expect(hub.type).toBe('hub');
    expect(hub.folder.template).toBe('hubFolder');
    expect(hub.sheets.map((s) => sheetLabel(hub, s))).toEqual(['La carte', "A · L'arrivée"]);
    expect(hub.data.events).toMatchObject([{ code: 'A', day: 1 }]);
    expect(surfaceOf(hub.folder, 2)).toBe('folderDeparture');
  });

  it('numbers the locations as they are added', () => {
    let hub = createPack('hub');
    hub = addLocation(hub).pack;
    hub = addLocation(hub).pack;
    expect(hub.data.locations.map((l) => l.number)).toEqual([1, 2]);
    expect(hub.sheets.filter((s) => s.role === 'location')).toHaveLength(2);
  });

  it('switches the chemise template with the type', () => {
    const pack = setPackType(createPack(), 'hub');
    expect(pack.folder.template).toBe('hubFolder');
    expect(setPackType(pack, 'expedition').folder.template).toBe('folder');
  });
});

describe('Salicorne', () => {
  const salicorne = salicornePack();

  it('reproduces the tree of the prototype', () => {
    expect(hubGroups(salicorne).map((g) => [g.label, g.sheets.map((s) => sheetLabel(salicorne, s))])).toEqual([
      ['Référence', ['La carte', 'Les nuits']],
      [
        'Lieux',
        [
          'Lieu 1 · Le port aux sauniers',
          'Lieu 2 · Le marché du sel',
          "Lieu 3 · L'auberge de la Lanterne verte",
          'Lieu 4 · Le Prieuré des Lanternes',
          'Lieu 5 · La caserne du Guet',
          'Lieu 6 · Les Vasières, le quartier bas',
          'Lieu 7 · La maison Varlet',
        ],
      ],
      ['Événements', ["A · L'arrivée", 'E1 · Le convoi vide', 'E2 · La nuit sans lanternes', 'E3 · La foire au sel', 'E4 · Le départ']],
    ]);
    expect(readingSheets(salicorne)[0].name).toBe('La carte');
  });

  it('locks the maison Varlet until E2', () => {
    const varlet = salicorne.data.locations.find((l) => l.number === 7)!;
    expect(lockLabel(salicorne.data, varlet)).toBe('après E2');
  });

  it('shows the cover of the chemise de hub', () => {
    expect(numberLabel(salicorne)).toBe('Pack 2 · hub');
    expect(technicalSheetText(salicorne)).toBe('6 jours · ville semi-ouverte · nouvelles règles : visites, logement, État de la ville');
    const cover = plain(render(salicorne, salicorne.folder, 0));
    expect(cover).toContain('Pack 2 · hub');
    expect(cover).toContain('Salicorne, la cité du sel');
  });

  it('shows the three defeat boxes and the state of the city', () => {
    const defeat = plain(render(salicorne, salicorne.folder, 1));
    for (const title of ['En ville', 'Dans les Vasières', "Pendant un retour d'expédition"]) expect(defeat).toContain(title);
    const back = plain(render(salicorne, salicorne.folder, 3));
    expect(back).toContain('État de la ville');
    expect(back).toContain('Crypte des Varlet');
    expect(back).toContain('purifiée');
  });

  it('places every block where it is allowed and has no error', () => {
    for (const sheet of [...salicorne.sheets, salicorne.folder])
      sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
    const issues = runChecks(salicorne, new Map(), campaignIndex('c', [salicorne]));
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
  });

  it('round-trips through the file format', () => {
    const back = parse(serialize(salicorne));
    expect(back.migratedFrom).toBeUndefined();
    expect(back.pack.type).toBe('hub');
    expect(back.pack.data.hubStates).toEqual(salicorne.data.hubStates);
  });
});

describe('free defeat symbols', () => {
  it('accepts a symbol outside the suggested list', () => {
    const pack = createPack();
    pack.data.defeats = [{ id: 'd', symbol: '☾', title: 'La nuit', text: [] }];
    pack.folder.faces[1].blocks = [createBlock('defeatBox', { defeat: 'd' })];
    pack.sheets[0].faces[0].blocks = [createBlock('dayHeader', { day: 1, subtitle: '', environment: '', defeatSymbol: '☾' })];
    expect(plain(render(pack, pack.folder, 1))).toContain('☾');
    expect(runChecks(pack).filter((i) => i.message.includes('défaite'))).toEqual([]);
  });
});

describe('format 4 → 5', () => {
  const v4 = (links: object) => {
    const pack = JSON.parse(serialize(createPack()));
    pack.version = 4;
    delete pack.pack.type;
    delete pack.pack.setting;
    pack.pack.links = links;
    return JSON.stringify(pack);
  };

  it('keeps a pack alone linear', () => {
    const { pack, migratedFrom } = parse(v4({ hub: null }));
    expect(FILE_VERSION).toBe(5);
    expect(migratedFrom).toBe(4);
    expect(pack.type).toBe('linear');
    expect(pack.setting).toBe('');
  });

  it('turns the declared expeditions into pack data', () => {
    const { pack } = parse(v4({ hub: null, expeditions: [{ pack: 'gue-noir', title: 'Les otages du Gué-Noir', day: 2 }] }));
    expect(pack.type).toBe('linear');
    expect(pack.links).toEqual({ hub: null });
    expect(pack.data.expeditions).toMatchObject([{ pack: 'gue-noir', title: 'Les otages du Gué-Noir', day: 2, reward: '' }]);
  });

  it('keeps a pack that left from a hub linear, with its hub', () => {
    const { pack } = parse(v4({ hub: { pack: 'salicorne', title: 'Salicorne' }, expeditions: [] }));
    expect(pack.type).toBe('linear');
    expect(pack.links.hub?.pack).toBe('salicorne');
  });
});

describe('pack type labels', () => {
  it('name the type of every pack in the campaign list', () => {
    expect(campaignPackLabel({ type: 'linear', number: 1 })).toBe('Pack 1 · linéaire');
    expect(campaignPackLabel({ type: 'hub', number: 2 })).toBe('Pack 2 · hub');
    expect(campaignPackLabel({ type: 'expedition', number: 3 })).toBe('Expédition 3');
  });
});
