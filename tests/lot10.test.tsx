import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { campaignIndex, crossKey } from '../src/model/campaign';
import { runChecks } from '../src/model/checks';
import { effectTargetName } from '../src/model/data';
import { buildCampaignLandmarkGraph, buildLandmarkGraph } from '../src/model/landmarkgraph';
import { buildStepMap } from '../src/model/stepmap';
import { freeOrderHpBonus, simulateCampaign, simulateHub } from '../src/model/simulation';
import { faceDirectory } from '../src/model/hub';
import { stepNumbers } from '../src/model/pack';
import type { Pack } from '../src/model/types';
import { packSheetOf, RenderContext, type PlayState, type PlayValue } from '../src/render/context';
import { Face } from '../src/render/Face';
import { embeddedFiles, embedJson, readEmbedded } from '../src/player/embed';
import { isLocked, packPlayState } from '../src/player/Player';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';
import { examplePack } from '../src/samples/creuxval/pack';

const creuxval = examplePack();
const salicorne = salicornePack();
const gueNoir = gueNoirPack();
const varlet = varletPack();
const packs = [creuxval, salicorne, gueNoir, varlet];
const campaign = campaignIndex('La route du sel', packs);
const messages = (p: Pack, index = campaign) => runChecks(p, new Map(), index).map((i) => `${i.level}: ${i.message}`);

function memory(): PlayState & { values: Record<string, PlayValue> } {
  const values: Record<string, PlayValue> = {};
  return { values, get: (k) => values[k], set: (k, v) => (values[k] = v) };
}

describe('campaign checks', () => {
  it('find no issue in the example campaign', () => {
    for (const p of packs) expect(messages(p)).toEqual([]);
  });

  it('report a locked location that nothing unlocks', () => {
    const p = salicornePack();
    const house = p.data.locations.find((l) => l.number === 7)!;
    house.lockEvent = 'gone';
    expect(messages(p)).toContain("error: Le lieu « La maison Varlet » est verrouillé, mais aucun événement ne le débloque : choisis l'événement qui l'ouvre.");
    Object.assign(house, { lockKind: 'day', lockDay: 9 });
    expect(messages(p)).toContain('error: Le lieu « La maison Varlet » ne s\'ouvre qu\'au jour 9, hors du séjour (jours 1 à 6) : rien ne le débloque.');
  });

  it('report an event without day, and two events on the same day', () => {
    const p = salicornePack();
    p.data.events[1].day = p.data.events[2].day;
    p.data.events[3].day = 0;
    const found = messages(p);
    expect(found.some((m) => m.startsWith('error: Plusieurs événements tombent le jour'))).toBe(true);
    expect(found.some((m) => /^error: L'événement « .+ » n'a pas de jour\.$/.test(m))).toBe(true);
  });

  it('report an expedition without return sheet, on both sides', () => {
    const p = gueNoirPack();
    p.sheets = p.sheets.filter((s) => s.role !== 'return');
    const index = campaignIndex('c', [salicorne, p, varlet]);
    expect(messages(p, index)).toContain('warning: Cette expédition part du hub « Salicorne, la cité du sel » mais n\'a pas de feuille de retour.');
    expect(messages(salicorne, index)).toContain("warning: L'expédition « Les otages du Gué-Noir » n'a pas de feuille de retour.");
  });

  it('report a state of the hub that a return sets but nothing reads', () => {
    const v = varletPack();
    // The return of the Varlet no longer reads that the hostages are still held.
    for (const s of v.sheets) for (const f of s.faces) for (const b of f.blocks) b.effects = b.effects?.filter((e) => !(e.target.kind === 'state' && e.verb === 'requires'));
    const index = campaignIndex('c', [salicorne, gueNoir, v]);
    const found = messages(salicorne, index);
    expect(found).toContain("warning: L'état « Otages du Gué-Noir » est modifié par un retour d'expédition, mais rien ne le lit (effet « Requiert ») dans la campagne.");
    expect(found).not.toContain("warning: L'état « Convois du sel » est modifié par un retour d'expédition, mais rien ne le lit (effet « Requiert ») dans la campagne.");
  });

  it('report a shared resource spent in an expedition that the hub never gives', () => {
    const hub = salicornePack();
    for (const s of hub.sheets)
      for (const f of s.faces)
        for (const b of f.blocks) {
          b.effects = b.effects?.filter((e) => e.target.id !== 'sa-sel-beni');
          if (b.type === 'shop') b.params.items = b.params.items.map((i) => ({ ...i, resource: i.resource === 'sa-sel-beni' ? '' : i.resource }));
          b.children?.forEach((c) => (c.effects = c.effects?.filter((e) => e.target.id !== 'sa-sel-beni')));
        }
    const index = campaignIndex('c', [hub, gueNoir, varlet]);
    expect(messages(varlet, index)).toContain('warning: La ressource partagée « Sel béni (poignées) » est consommée ici, mais rien ne la donne dans « Salicorne, la cité du sel ».');
  });

  it('count the uses in the other packs: hub landmarks required by an expedition, hub echoes ticked by a return', () => {
    // Alone, the hub cannot see them; in the campaign (first test), nothing is reported.
    expect(runChecks(salicorne).map((i) => `${i.level}: ${i.message}`)).toEqual(
      expect.arrayContaining(["warning: Le repère « Passage des Vasières » est obtenu mais jamais testé.", "warning: L'écho « Le Guet » n'a pas de règle d'attribution (effet « Donne » sur cet écho, dans les Récompenses par exemple)."]),
    );
  });

  it('names a state of the hub as an effect target, in the hub and from an expedition', () => {
    expect(effectTargetName(salicorne, { kind: 'state', id: 'sa-convois', outcome: 'sécurisés' })).toBe('Convois du sel : sécurisés');
    expect(effectTargetName(gueNoir, { kind: 'state', id: 'sa-convois', outcome: 'sécurisés', pack: 'salicorne' }, campaign)).toBe('Convois du sel : sécurisés (Salicorne)');
  });
});

describe('carte des étapes', () => {
  it('gives a hub one column per face of location and event, grouped by role', () => {
    const map = buildStepMap(salicorne, campaign);
    expect(map.columns.slice(0, 3).map((c) => `${c.group} ${c.label}`)).toEqual(['Lieux 1 R', 'Lieux 1 V', 'Lieux 2 R']);
    expect(map.columns.some((c) => c.label === 'E2 R' && c.group === 'Événements')).toBe(true);
    expect(map.columns.every((c) => c.wholeFace)).toBe(true);
  });

  it('shows the return steps as R1, R2, and the hub landmarks an expedition requires', () => {
    const map = buildStepMap(gueNoir, campaign);
    expect(map.columns.filter((c) => c.group === 'Retour').map((c) => c.label)).toEqual(['R1', 'R2']);
    const titles = map.groups.map((g) => g.title);
    expect(titles).toEqual(expect.arrayContaining(['Repères de Salicorne', 'États de Salicorne', 'Échos de Salicorne']));
    expect(map.groups.find((g) => g.title === 'Repères de Salicorne')!.rows.map((r) => r.label)).toContain('Contact au port');
  });
});

describe('graphe des repères', () => {
  it('draws arrows from the hub to the expeditions in campaign mode', () => {
    const graph = buildCampaignLandmarkGraph([salicorne, gueNoir, varlet]);
    const port = graph.lanes.find((l) => l.name === 'Contact au port (Salicorne)')!;
    expect(port.edges.some((e) => e.cross && graph.columns[e.to].pack === 'gue-noir')).toBe(true);
    // Only the landmarks used in more than one pack.
    expect(graph.lanes.every((l) => new Set(l.nodes.map((n) => graph.columns[n.column].pack)).size > 1)).toBe(true);
    expect(graph.lanes.some((l) => l.name.startsWith('Camp alerté'))).toBe(false);
  });

  it('keeps one pack apart outside the campaign mode', () => {
    const graph = buildLandmarkGraph(gueNoir);
    expect(graph.lanes.map((l) => l.name)).not.toContain('Contact au port');
    expect(graph.lanes.every((l) => l.edges.every((e) => !e.cross))).toBe(true);
  });
});

describe('équilibrage', () => {
  it('draws the visits of a hub day after day', () => {
    const sim = simulateHub(salicorne, 300);
    expect(sim.checkpoints).toEqual(['Jour 1', 'Jour 2', 'Jour 3', 'Jour 4', 'Jour 5', 'Jour 6']);
    const gold = sim.series.find((s) => s.name === 'Or')!;
    expect(gold.points[5].high).toBeGreaterThan(gold.points[5].low);
    expect(sim.series.map((s) => s.name)).toContain('Sel béni (poignées)');
  });

  it('plays the campaign in both orders, the second expedition with its free order', () => {
    expect(freeOrderHpBonus(varlet)).toBe(2);
    const runs = simulateCampaign(salicorne, [gueNoir, varlet], 200);
    expect(runs.map((r) => r.order.join(' puis '))).toEqual(['Gué-Noir puis Varlet', 'Varlet puis Gué-Noir']);
    expect(runs[0].simulation.checkpoints).toEqual(['Salicorne', 'Gué-Noir', 'Gué-Noir · retour', 'Varlet', 'Varlet · retour']);
    // The shared resource of the hub goes on in the expeditions.
    expect(runs[0].simulation.series.some((s) => s.key === 'salicorne/sa-sel-beni')).toBe(true);
  });
});

describe('campaign played', () => {
  it('keeps each pack its boxes, and shares the game and the shared resources of the hub', () => {
    const shared = memory();
    const hub = packPlayState(shared, salicorne);
    const exp = packPlayState(shared, gueNoir);
    hub.set('res:sa-sel-beni', 2);
    expect(exp.get(`res:${crossKey('salicorne', 'sa-sel-beni')}`)).toBe(2);
    hub.set('res:game:or', 5);
    expect(exp.get('res:game:or')).toBe(5);
    hub.set('check:landmark:x', true);
    expect(exp.get('check:landmark:x')).toBeUndefined();
    expect(Object.keys(shared.values)).toEqual(['res:@salicorne/sa-sel-beni', 'res:game:or', 'salicorne|check:landmark:x']);
  });

  it('greys a locked location until its event is read', () => {
    const play = memory();
    const house = salicorne.data.locations.find((l) => l.number === 7)!;
    expect(isLocked(salicorne, play, house)).toBe(true);
    const e2 = salicorne.sheets.find((s) => s.role === 'event' && s.item === house.lockEvent)!;
    play.set(`seen:${e2.id}`, true);
    expect(isLocked(salicorne, play, house)).toBe(false);
    const map = salicorne.sheets.find((s) => s.name === 'La carte')!;
    const html = (p: PlayState) =>
      renderToString(
        <RenderContext.Provider
          value={{
            numbers: stepNumbers(salicorne),
            data: salicorne.data,
            nightRows: salicorne.nightRows,
            pack: packSheetOf(salicorne, campaign),
            resolveAsset: () => undefined,
            faces: faceDirectory(salicorne, campaign),
            play: p,
            goto: () => {},
            locked: (l) => isLocked(salicorne, p, l),
          }}
        >
          <Face sheet={map} faceIndex={2} />
        </RenderContext.Provider>,
      );
    expect(html(memory())).toContain('location-row location-row--locked');
    expect(html(play)).not.toContain('location-row--locked');
  });

  it('embeds every pack of a campaign in the web export', () => {
    const text = embedJson({ files: ['{"a":1}', '{"b":2}'], title: 'La route du sel', characterFlap: creuxval.characterFlap });
    const back = readEmbedded(text)!;
    expect(embeddedFiles(back)).toEqual(['{"a":1}', '{"b":2}']);
    expect(back.title).toBe('La route du sel');
  });
});
