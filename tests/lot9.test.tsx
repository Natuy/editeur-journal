import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { enemyOf } from '../src/model/balance';
import { campaignIndex } from '../src/model/campaign';
import { runChecks } from '../src/model/checks';
import { enemyCard } from '../src/model/enemies';
import { faceDirectory } from '../src/model/hub';
import { createBlock, createPack, returnSteps, stepNumbers } from '../src/model/pack';
import { SURFACE_ALLOWED } from '../src/model/placement';
import { refIndex } from '../src/model/refs';
import type { Block, Pack, Sheet } from '../src/model/types';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';
import { examplePack } from '../src/samples/creuxval/pack';

const salicorne = salicornePack();
const gueNoir = gueNoirPack();
const varlet = varletPack();
const campaign = campaignIndex('La route du sel', [examplePack(), salicorne, gueNoir, varlet]);

const render = (p: Pack, sheet: Sheet, i: number, alone = false) => {
  const index = alone ? undefined : campaign;
  return renderToString(
    <RenderContext.Provider
      value={{
        numbers: stepNumbers(p),
        data: p.data,
        nightRows: p.nightRows,
        pack: packSheetOf(p, index),
        resolveAsset: () => undefined,
        campaign: index,
        faces: faceDirectory(p, index),
      }}
    >
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );
};
const plain = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const back = (p: Pack) => p.sheets.find((s) => s.role === 'return')!;
const day = (p: Pack, n: number) => p.sheets.find((s) => s.role === 'day' && s.days[0] === n)!;
const blocks = (sheet: Sheet, type: Block['type']) => sheet.faces.flatMap((f) => f.blocks).filter((b) => b.type === type);

describe('return sheet', () => {
  it('numbers its steps R1, R2, apart from the steps of the days', () => {
    const numbers = stepNumbers(gueNoir);
    const steps = blocks(back(gueNoir), 'step');
    expect(steps.map((s) => numbers.get(s.id))).toEqual([1, 2]);
    expect(returnSteps(gueNoir).size).toBe(2);
    expect(plain(render(gueNoir, back(gueNoir), 0))).toContain('R1 L\'arrivée');
    expect(plain(render(gueNoir, back(gueNoir), 3))).toMatch(/^R2 Le tableau du Guet/);
    // A renvoi d'étape {§…} never points to a step of the return.
    expect([...refIndex(gueNoir).steps.values()].some((id) => steps.some((s) => s.id === id))).toBe(false);
  });

  it('heads the return with the hub and the days in town', () => {
    const text = plain(render(gueNoir, back(gueNoir), 0));
    expect(text).toMatch(/^Retour à Salicorne · 2 jours 0 PV : encart ■ Le port/);
    expect(plain(render(gueNoir, back(gueNoir), 0, true))).toMatch(/^Retour à Salicorne · 2 jours/);
  });

  it('lists the locations that changed, under the hub names', () => {
    const text = plain(render(varlet, back(varlet), 1));
    expect(text).toContain('Les lieux qui ont changé Lis ces encarts au lieu du verso habituel du lieu.');
    expect(text).toContain("Maison Varlet : la récompense t'attend.");
    expect(text).toContain('Guilde des Sauniers : (au port)');
  });

  it('falls back to the short name of the location when the label is empty', () => {
    const pack = gueNoirPack();
    const change = back(pack).faces[1].blocks[0] as Extract<Block, { type: 'locationChange' }>;
    change.params.entries[3].label = '';
    expect(plain(render(pack, back(pack), 1))).toContain('Les Vasières : si la Pie est ralliée');
  });

  it('sleeps in town: the hub lodgings under « Où dors-tu ? »', () => {
    const text = plain(render(gueNoir, back(gueNoir), 2));
    expect(text).toContain('Nuit du retour, jour 1');
    expect(text).toContain('Ration optionnelle +1 PV Où dors-tu ? Auberge (2 or)');
  });

  it('opens the next expedition from the noticeboard', () => {
    expect(render(gueNoir, back(gueNoir), 3)).toContain('Partir pour la crypte des Varlet');
    expect(plain(render(gueNoir, gueNoir.folder, 2))).toContain('Ouvrir le retour à Salicorne');
  });

  it('reads its defeat badge in the hub, not in the expedition', () => {
    expect(gueNoir.data.defeats.some((d) => d.symbol === '■')).toBe(false);
    expect(runChecks(gueNoir, new Map(), campaign).filter((i) => i.level === 'error')).toEqual([]);
    const lost = campaignIndex('t', [{ ...salicorne, data: { ...salicorne.data, defeats: salicorne.data.defeats.filter((d) => d.symbol !== '■') } }, gueNoir]);
    expect(runChecks(gueNoir, new Map(), lost).map((i) => i.message)).toContain('Le badge de défaite ■ renvoie à un encart absent des données du hub (Salicorne).');
  });

  it('is allowed the return components', () => {
    expect(SURFACE_ALLOWED.returnFace).toEqual(expect.arrayContaining(['locationChange', 'tierTable', 'faceLink', 'sectionTitle', 'nightList']));
  });
});

describe('Bloc ennemi', () => {
  it('draws one row of PV per enemy of a group, and its condition', () => {
    const html = render(gueNoir, day(gueNoir, 4), 0);
    const text = plain(html);
    expect(text).toContain('Bandits (2, ou 3 avec Camp alerté) PV');
    expect(text).toContain("Lance l'intention une fois par bandit encore debout.");
    const card = html.slice(html.indexOf('class="enemy"'));
    expect(card.match(/class="track"/g)?.length).toBe(3);
  });

  it('reads a renvoi in the pack data', () => {
    const sale = blocks(day(varlet, 2), 'enemy')[0] as Extract<Block, { type: 'enemy' }>;
    expect(enemyCard(sale.params, varlet.data).name).toBe('Salé');
    const text = plain(render(varlet, day(varlet, 2), 0));
    expect(text).toContain('Salé PV');
    expect(text).toContain('Ton attaque : 2d6 + Force ≥ 7 inflige 2 dégâts (+2 à la torche, coche 1 Éveil).');
    expect(text).toContain('3–4 Griffe : tu perds 2 PV.');
  });

  it('reminds a declared enemy in one line, where its card is', () => {
    const text = plain(render(varlet, back(varlet), 2));
    expect(text).toContain("Salé errant (même carte qu'au jour 2) :");
    expect(text).not.toContain('Ton attaque');
  });

  it('puts the called enemy and the seal on one line', () => {
    const text = plain(render(varlet, day(varlet, 5), 0));
    expect(text).toContain('Sceau : · Salé relevé :');
    expect(text).toContain('Rage À la moitié de ses PV ou moins');
  });

  it('adds up the PV of a group in the balance, as an approximation', () => {
    const bandits = blocks(day(gueNoir, 4), 'enemy')[0] as Extract<Block, { type: 'enemy' }>;
    const reading = enemyOf(bandits, gueNoir.data);
    expect(reading.hp).toBe(10);
    expect(reading.approximate).toBe(true);
  });

  it('reports a renvoi to a deleted enemy', () => {
    const pack = varletPack();
    pack.data.enemies = [];
    expect(runChecks(pack, new Map(), campaign).some((i) => i.level === 'error' && /ennemi/i.test(i.message))).toBe(true);
  });
});

describe('table de paliers', () => {
  it('reads the tiers of a track', () => {
    const text = plain(render(varlet, day(varlet, 4), 1));
    expect(text).toContain("Selon les cases d'Éveil cochées : Éveil Aymar au combat 0 à 1 À moitié endormi : 14 PV");
    expect(text).toContain('3 Furieux : 22 PV, il commence en Rage');
  });

  it('warns when it reads no value', () => {
    const pack = createPack();
    pack.sheets[0].faces[0].blocks = [{ ...createBlock('consequences', { title: 'Au réveil' }), children: [createBlock('tierTable')] }];
    expect(runChecks(pack).some((i) => i.level === 'warning' && /palier/i.test(i.message))).toBe(true);
  });
});

describe('the expeditions in full', () => {
  it('merge the free order into the rules of the defeat face', () => {
    const text = plain(render(varlet, varlet.folder, 1));
    expect(text).toContain("L'Éveil de l'aïeul : 3 cases.");
    expect(text).toMatch(/plus le combat final est dur\. Ordre libre : si tu as déjà fini une expédition depuis Salicorne, chaque ennemi a \+2 PV\./);
    expect(text.match(/Ordre libre/g)?.length).toBe(1);
  });

  it('have neither error nor warning in the campaign', () => {
    for (const pack of [gueNoir, varlet]) expect(runChecks(pack, new Map(), campaign)).toEqual([]);
  });

  it('heads the second face of a day without badge (« Jour 1 · ◌ Brume »)', () => {
    expect(plain(render(gueNoir, day(gueNoir, 1), 1))).toMatch(/^Jour 1 · ◌ Brume 2 La Brume tombe/);
  });
});
