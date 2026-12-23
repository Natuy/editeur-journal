import { renderToString } from 'preact-render-to-string';
import { describe, expect, it, vi } from 'vitest';
import { campaignIndex, refreshCrossRefs } from '../src/model/campaign';
import { runChecks } from '../src/model/checks';
import { FILE_VERSION, keepCitedOutcomes, parse, serialize } from '../src/model/file';
import { faceDirectory, faceTarget, faceTargets } from '../src/model/hub';
import { createBlock, createPack, createRoleSheet, replacedLocation, sheetLabel, stepNumbers } from '../src/model/pack';
import { allowedTypes, checkFace, surfaceOf } from '../src/model/placement';
import { refIndex } from '../src/model/refs';
import { simulateCampaign } from '../src/model/simulation';
import type { Pack, Sheet } from '../src/model/types';
import { campaignViews, markReturned, packPlayState, replacementFor } from '../src/player/Player';
import { packSheetOf, RenderContext, type PlayState, type PlayValue } from '../src/render/context';
import { Face } from '../src/render/Face';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';

// The file actions read the address of the page (web export).
vi.stubGlobal('location', { href: 'http://localhost/' });
const { migrationNotice } = await import('../src/editor/fileActions');

const plain = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const render = (p: Pack, sheet: Sheet, i: number, packs?: Pack[], play?: PlayState) => {
  const campaign = packs && campaignIndex('c', packs);
  return renderToString(
    <RenderContext.Provider
      value={{ numbers: stepNumbers(p), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p, campaign), resolveAsset: () => undefined, campaign, faces: faceDirectory(p, campaign), play }}
    >
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );
};

function memory(): PlayState {
  const values: Record<string, PlayValue> = {};
  return { get: (k) => values[k], set: (k, v) => (values[k] = v) };
}

/** An expedition of the campaign with a replacement sheet for a location of Salicorne. */
function replacing(pack: Pack, hub: Pack, item: string, condition?: Sheet['condition']): { pack: Pack; sheet: Sheet } {
  const location = hub.data.locations.find((l) => l.id === item)!;
  const sheet: Sheet = { ...createRoleSheet(pack, 'replacement', 'single'), item, location: replacedLocation(location), ...(condition ? { condition } : {}) };
  sheet.faces[0].blocks.push(createBlock('step', { title: 'Les ruines' }));
  return { pack: { ...pack, sheets: [...pack.sheets, sheet] }, sheet };
}
const OPEN = { id: 'va-crypte', outcome: 'ouverte', subject: 'La crypte' };

describe('replacement sheet', () => {
  const hub = salicornePack();
  const { pack: varlet, sheet } = replacing(varletPack(), hub, 'sa-l4', OPEN);
  const packs = [hub, gueNoirPack(), varlet];

  it('keeps the number and name of the location, even without the hub', () => {
    expect(sheetLabel(varlet, sheet)).toBe('Remplace le Lieu 4 · Le Prieuré des Lanternes');
    expect(plain(render(varlet, sheet, 0))).toMatch(/^Lieu 4 · première visite 0 PV : encart ●/);
    expect(plain(render(varlet, sheet, 1))).toMatch(/^Lieu 4 · visites courantes/);
  });

  it('numbers its steps apart: N1', () => {
    expect(plain(render(varlet, sheet, 0))).toContain('N1 Les ruines');
    const step = sheet.faces[0].blocks[2].id;
    expect([...refIndex(varlet).steps.values()]).not.toContain(step);
    expect(stepNumbers(varlet).get(varlet.sheets[0].faces[0].blocks.find((b) => b.type === 'step')!.id)).toBe(1);
  });

  it('accepts the components of a location', () => {
    sheet.faces.forEach((face, i) => expect(checkFace(face, surfaceOf(sheet, i))).toEqual([]));
    expect(surfaceOf(sheet, 1)).toBe('locationVerso');
  });

  it('writes the consigne on the return sheet, before the Consigne de tourne', () => {
    const back = varlet.sheets.find((s) => s.role === 'return')!;
    const text = plain(render(varlet, back, 0, packs));
    expect(text).toMatch(/Si tu as La crypte : ouverte ?, remplace la feuille du Lieu 4 \(Le Prieuré des Lanternes\).* pochette de Salicorne\..*Tu as 2 jours en ville/);
    expect(plain(render(varletPack(), varletPack().sheets.find((s) => s.role === 'return')!, 0))).not.toContain('remplace la feuille');
  });

  it('follows the renames of the hub', () => {
    const renamed = salicornePack();
    renamed.data.locations.find((l) => l.id === 'sa-l4')!.name = 'Le Prieuré éteint';
    const next = refreshCrossRefs(varlet, campaignIndex('c', [renamed, varlet]));
    expect(next.sheets.at(-1)!.location!.name).toBe('Le Prieuré éteint');
    expect(refreshCrossRefs(next, campaignIndex('c', [renamed, next]))).toBe(next);
  });

  it('points to the faces of the hub', () => {
    const index = campaignIndex('c', packs);
    const target = faceTarget(hub.sheets[0].id, 1, hub.id);
    expect(faceTargets(varlet, index)).toContainEqual({ value: target, label: `${faceDirectory(hub).names.get(faceTarget(hub.sheets[0].id, 1))} (Salicorne)`, group: 'Faces de Salicorne' });
    const linked = replacing(varletPack(), hub, 'sa-l4');
    linked.sheet.faces[1].blocks.push(createBlock('faceLink', { target, label: 'Retour à la carte' }));
    expect(runChecks(linked.pack, new Map(), campaignIndex('c', [hub, gueNoirPack(), linked.pack])).filter((i) => i.message.includes('renvoi vers une face'))).toEqual([]);
    expect(runChecks(linked.pack).filter((i) => i.message.includes('renvoi vers une face')).map((i) => i.level)).toContain('warning');
  });

  it('is left out of the days in the campaign simulation', () => {
    const run = simulateCampaign(hub, [varlet], 20)[0];
    expect(run.simulation.checkpoints).toEqual(['Salicorne', 'Varlet', 'Varlet · retour']);
  });
});

describe('checks of the replacement sheets', () => {
  const hub = salicornePack();
  const found = (p: Pack, others: Pack[]) => runChecks(p, new Map(), campaignIndex('c', [p, ...others])).map((i) => `${i.level}: ${i.message}`);

  it('find nothing on a complete one', () => {
    const { pack } = replacing(varletPack(), hub, 'sa-l4', OPEN);
    expect(found(pack, [hub, gueNoirPack()]).filter((m) => m.includes('empla'))).toEqual([]);
  });

  it('report a missing location, a deleted one and an absent hub', () => {
    const { pack, sheet } = replacing(varletPack(), hub, 'sa-l4');
    expect(runChecks(pack).map((i) => i.message)).toContain("La feuille de remplacement vise un lieu d'un hub absent : ouvre la campagne pour le vérifier.");
    sheet.item = 'gone';
    expect(found(pack, [hub])).toContain("error: La feuille de remplacement vise un lieu qui n'existe plus dans « Salicorne, la cité du sel ».");
    sheet.item = '';
    expect(found(pack, [hub])).toContain('error: La feuille de remplacement ne vise aucun lieu : choisis-le dans les paramètres de la feuille.');
  });

  it('report an outcome that is gone', () => {
    const { pack } = replacing(varletPack(), hub, 'sa-l4', { ...OPEN, outcome: 'noyée' });
    expect(found(pack, [hub])).toContain("error: La condition du remplacement vise l'issue « La crypte : noyée », qui n'existe plus.");
  });

  it('warn when two expeditions replace the same location', () => {
    const a = replacing(varletPack(), hub, 'sa-l2').pack;
    const b = replacing(gueNoirPack(), hub, 'sa-l2').pack;
    expect(found(a, [hub, b])).toContain("warning: « Les otages du Gué-Noir » remplace aussi ce lieu : la dernière expédition jouée l'emporte.");
    expect(found(b, [hub, a])).toContain("warning: « La crypte des Varlet » remplace aussi ce lieu : la dernière expédition jouée l'emporte.");
  });
});

describe('campaign played with replacements', () => {
  const hub = salicornePack();
  const asset = () => undefined;
  const played = (...packs: Pack[]) => packs.map((pack) => ({ pack, resolveAsset: asset }));

  it('replaces the sheet once the return is read and the condition ticked', () => {
    const { pack: varlet, sheet } = replacing(varletPack(), hub, 'sa-l4', OPEN);
    const packs = played(hub, varlet);
    const shared = memory();
    const now = () => replacementFor(packs, shared, hub, 'sa-l4')?.sheet;
    packPlayState(shared, varlet).set('echo:va-crypte', 'ouverte');
    expect(now()).toBeUndefined();
    markReturned(packs, shared, varlet);
    expect(now()).toBe(sheet);
    const views = campaignViews(packs, shared, hub);
    expect(views.filter((v) => v.replaced).map((v) => v.sheet)).toEqual([sheet, sheet]);
    expect(views).toHaveLength(campaignViews(packs, memory(), hub).length);
    packPlayState(shared, varlet).set('echo:va-crypte', 'scellée');
    expect(now()).toBeUndefined();
  });

  it('gives the last expedition played the last word', () => {
    const a = replacing(varletPack(), hub, 'sa-l2');
    const b = replacing(gueNoirPack(), hub, 'sa-l2');
    const packs = played(hub, a.pack, b.pack);
    const shared = memory();
    markReturned(packs, shared, b.pack);
    expect(replacementFor(packs, shared, hub, 'sa-l2')?.sheet).toBe(b.sheet);
    markReturned(packs, shared, a.pack);
    // Reading a return again does not change the order.
    markReturned(packs, shared, b.pack);
    expect(replacementFor(packs, shared, hub, 'sa-l2')?.sheet).toBe(a.sheet);
  });

  it('ticks one outcome of an echo at a time', () => {
    const play = memory();
    play.set('echo:sa-lanternes', 'rallumées');
    const html = render(hub, hub.folder, 3, undefined, play);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-checked="true"[^>]*><\/i>rallumées/);
  });
});

describe('format 5 → 6', () => {
  /** A format 5 file: hub states, « ordre libre », the way the lots 6 to 10 saved them. */
  const v5 = (type: 'hub' | 'expedition', change: (pack: Record<string, any>) => void) => {
    const file = JSON.parse(serialize(createPack(type)));
    file.version = 5;
    file.pack.freeOrder = '';
    file.pack.data.hubStates = [];
    change(file.pack);
    return JSON.stringify(file);
  };
  const states = [
    { id: 's1', subject: 'Convois', outcomes: ['coupés', 'sécurisés'], start: 'coupés' },
    { id: 's2', subject: 'Otages', outcomes: ['retenus', 'libérés'], start: 'retenus' },
  ];
  const hubFile = (extra: (pack: Record<string, any>) => void = () => {}) =>
    v5('hub', (p) => {
      p.id = 'hub';
      p.data.hubStates = structuredClone(states);
      p.folder.faces[3].blocks.push({ id: 'line', type: 'echoLine', params: { echo: '', state: 's1' } });
      extra(p);
    });

  it('turns the hub states into echoes, without their start outcome', () => {
    const { pack, migratedFrom, notes } = parse(hubFile());
    expect(FILE_VERSION).toBe(6);
    expect(migratedFrom).toBe(5);
    expect(pack.data.echoes).toEqual([
      { id: 's1', subject: 'Convois', outcomes: ['sécurisés'] },
      { id: 's2', subject: 'Otages', outcomes: ['libérés'] },
    ]);
    expect('hubStates' in pack.data).toBe(false);
    expect(pack.folder.faces[3].blocks.at(-1)!.params).toEqual({ echo: 's1' });
    expect(notes).toEqual(['Les états du hub sont devenus des échos : rien de coché = situation de départ.']);
    expect(parse(serialize(pack))).not.toHaveProperty('notes');
  });

  it('keeps a start outcome the pack cites, in a text or an effect', () => {
    const { pack, notes } = parse(
      hubFile((p) => {
        p.sheets[0].faces[0].blocks.push({ id: 'n', type: 'faceNote', params: { text: 'Coche « Convois : coupés ».' } });
        p.sheets[1].faces[0].blocks.push({ id: 'st', type: 'step', params: { title: 'x' }, effects: [{ verb: 'requires', target: { kind: 'state', id: 's2', outcome: 'retenus' }, quantity: '', certainty: 'possible' }] });
      }),
    );
    expect(pack.data.echoes.map((e) => e.outcomes)).toEqual([['coupés', 'sécurisés'], ['retenus', 'libérés']]);
    expect(notes).toContain('Issues de départ gardées, car elles sont citées : « Convois : coupés », « Otages : retenus ».');
    expect(runChecks(pack).filter((i) => i.message.includes('effet vise'))).toEqual([]);
  });

  it('puts back a start outcome another pack of the campaign cites', () => {
    const hub = parse(hubFile());
    const exp = parse(
      v5('expedition', (p) => {
        p.sheets[0].faces[0].blocks.push({
          id: 'st',
          type: 'step',
          params: { title: 'x' },
          effects: [{ verb: 'requires', target: { kind: 'state', id: 's2', outcome: 'retenus', pack: 'hub' }, quantity: '', certainty: 'possible' }],
        });
      }),
    );
    expect(keepCitedOutcomes([hub, exp])).toEqual(['Issue de départ gardée, car elle est citée : « Otages : retenus ».']);
    expect(hub.pack.data.echoes.map((e) => e.outcomes)).toEqual([['sécurisés'], ['retenus', 'libérés']]);
    expect(runChecks(exp.pack, new Map(), campaignIndex('c', [hub.pack, exp.pack])).filter((i) => i.message.includes('effet'))).toEqual([]);
  });

  it('turns the free order into a rule, printed as before, and tells the author', () => {
    const { pack, notes, migratedFrom } = parse(v5('expedition', (p) => {
      p.freeOrder = 'chaque ennemi a +2 PV.';
      p.sheets[0].faces[0].blocks.push({ ...createBlock('enemy'), params: { ...createBlock('enemy').params, freeOrder: true } });
    }));
    expect(plain(render(pack, pack.folder, 1))).toMatch(/Ordre libre : chaque ennemi a \+2 PV\.$|Ordre libre : chaque ennemi a \+2 PV\. /);
    expect(plain(render(pack, pack.sheets[0], 0))).toContain('Ordre libre : chaque ennemi a +2 PV.');
    expect(migrationNotice([{ migratedFrom, notes }])).toContain('est devenu une règle ordinaire de la face défaite');
    expect(migrationNotice([{ migratedFrom }])).toContain('sans rien changer à son contenu');
  });

  it('keeps the encarts de lieu modifié of an old pack, reported and no longer offered', () => {
    const pack = gueNoirPack();
    const back = pack.sheets.find((s) => s.role === 'return')!;
    back.faces[1].blocks.push(createBlock('locationChange', { entries: [{ location: '', label: 'Port', condition: '', text: [{ type: 'text', text: 'le travail paie mieux.' }] }] }));
    const again = parse(serialize(pack)).pack;
    const sheet = again.sheets.find((s) => s.role === 'return')!;
    expect(plain(render(again, sheet, 1))).toContain('Port : le travail paie mieux.');
    expect(checkFace(sheet.faces[1], surfaceOf(sheet, 1))).toEqual([]);
    expect(runChecks(again).some((i) => i.level === 'warning' && i.message.includes("n'est plus proposé"))).toBe(true);
    expect(allowedTypes('returnFace')).not.toContain('locationChange');
  });
});
