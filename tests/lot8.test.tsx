import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/model/checks';
import { faceDirectory, faceTarget, lockNoticeText, ownEffects, printSheetName } from '../src/model/hub';
import { createBlock, createPack, removeSheet, stepNumbers } from '../src/model/pack';
import { allowedTypes, SURFACE_ALLOWED } from '../src/model/placement';
import type { Block, Pack, Sheet } from '../src/model/types';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { examplePack } from '../src/samples/creuxval/pack';

const render = (p: Pack, sheet: Sheet, i: number) =>
  renderToString(
    <RenderContext.Provider
      value={{ numbers: stepNumbers(p), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined, faces: faceDirectory(p) }}
    >
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );
const plain = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const salicorne = salicornePack();
const map = salicorne.sheets.find((s) => s.name === 'La carte')!;
const location = (n: number) => salicorne.sheets.find((s) => s.role === 'location' && salicorne.data.locations.find((l) => l.id === s.item)?.number === n)!;
const event = (code: string) => salicorne.sheets.find((s) => s.role === 'event' && salicorne.data.events.find((e) => e.id === s.item)?.code === code)!;

describe('hub components', () => {
  it('heads a location with its number, its side and its defeat box', () => {
    expect(plain(render(salicorne, location(6), 0))).toMatch(/^Lieu 6 · première visite 0 PV : encart ◆ Les Vasières, le quartier bas/);
    expect(plain(render(salicorne, location(6), 1))).toMatch(/^Lieu 6 · visites courantes Les Vasières, le quartier bas/);
  });

  it('lists the locations with their short name, unusual symbol and access day', () => {
    const index = plain(render(salicorne, map, 2));
    expect(index).toContain('1 · Le port aux sauniers Recto Verso');
    expect(index).toContain('6 · Les Vasières ◆ Recto Verso');
    expect(index).toContain('7 · La maison Varlet (dès le jour 4) Recto Verso');
    expect(index).toContain('Visites du jour Matin Après-midi Décoche les deux à chaque nouveau jour.');
  });

  it('generates the calendar from the events, free days included', () => {
    const calendar = plain(render(salicorne, map, 3));
    expect(calendar).toContain('Jour À lire avant la première visite Effet');
    expect(calendar).toContain("1 A · L'arrivée Une seule visite ce jour-là");
    expect(calendar).toContain('3 — Journée libre');
    expect(calendar).toContain('6 E4 · Le départ Une visite le matin, puis la face 3 de la chemise');
  });

  it('prints a renvoi as « → Feuille 7, recto », and shows its label on screen', () => {
    const html = render(salicorne, location(1), 1);
    expect(html).toContain('<span class="mini-button">Retour à la carte</span>');
    expect(html).toContain('<span class="link-print">→ La carte, faces 2–3</span>');
    const dir = faceDirectory(salicorne);
    expect(dir.names.get(faceTarget(location(7).id, 0))).toBe('Feuille 7, recto');
    expect(dir.names.get(faceTarget(event('E2').id, 1))).toBe('Feuille E2, verso');
    expect(dir.names.get(faceTarget(salicorne.folder.id, 2))).toBe('Chemise, face 3');
    expect(printSheetName(salicorne, map)).toBe('La carte');
  });

  it('takes the lock notice from the location', () => {
    expect(plain(render(salicorne, location(7), 0))).toContain("Verrouillée tant que la feuille E2 n'est pas lue.");
    expect(lockNoticeText(salicorne.data, { ...salicorne.data.locations[0], lockKind: 'day', lockDay: 4 })).toBe("Verrouillée jusqu'au jour 4.");
  });

  it('offers the expeditions in the first step of the departure', () => {
    const departure = plain(render(salicorne, salicorne.folder, 2));
    expect(departure).toContain('Choisis ton expédition parmi celles que tu as débloquées : Les otages du Gué-Noir · Expédition 1 La crypte des Varlet · Expédition 2');
    expect(departure).toContain('Ne range pas la chemise. Elle attend ton retour.');
  });

  it('titles the group of a night list (« Où dors-tu ? »)', () => {
    const nights = salicorne.sheets.find((s) => s.name === 'Les nuits')!;
    const text = plain(render(salicorne, nights, 0));
    expect(text).toContain('Ration optionnelle +1 PV Où dors-tu ? Auberge (2 or)');
    expect(text).not.toContain('Torche');
  });
});

describe('shop', () => {
  it('adds the « Effet » column, the price note, and generates the effects of its resources', () => {
    const market = location(2);
    const text = plain(render(salicorne, market, 1));
    expect(text).toContain('Article Prix Effet Ration 1 or +1 PV la nuit');
    expect(text).toContain('Prix de base : +1 or si « Prix au marché : +1 or » est coché, −1 or le jour de la foire.');
    const shop = market.faces[1].blocks.find((b) => b.type === 'shop')!;
    expect(ownEffects(shop).map((e) => e.target.id)).toEqual(['sa-huile', 'sa-sel-beni']);
  });

  it('shows services with their limit', () => {
    const pack = createPack();
    pack.sheets[0].faces[0].blocks = [
      createBlock('shop', { variant: 'services', items: [{ name: 'Soins', detail: '', price: '1 or', effect: '2 PV', limit: 'visit' }] }),
    ];
    expect(plain(render(pack, pack.sheets[0], 0))).toContain('Service Prix Effet Limite Soins 1 or 2 PV par visite');
  });

  it('keeps the shops of Creuxval as they were (two columns, no header)', () => {
    const creuxval = examplePack();
    const html = creuxval.sheets.flatMap((s) => s.faces.map((_, i) => render(creuxval, s, i))).join('');
    expect(html).toContain('<table class="shop"');
    expect(html).not.toContain('<thead>');
  });
});

describe('Salicorne in full', () => {
  it('numbers the steps across the locations, then the events', () => {
    const numbers = stepNumbers(salicorne);
    const first = (sheet: Sheet) => numbers.get(sheet.faces[0].blocks.find((b) => b.type === 'step')!.id);
    expect(first(location(1))).toBe(1);
    expect(first(location(7))).toBe(11);
    expect(first(event('A'))).toBe(12);
  });

  it('has no error', () => {
    expect(runChecks(salicorne).filter((i) => i.level === 'error')).toEqual([]);
  });

  it('reports a renvoi to a deleted face', () => {
    const pack = removeSheet(salicorne, map.id);
    const messages = runChecks(pack).map((i) => i.message);
    expect(messages).toContain('Un renvoi vers une face vise une face supprimée.');
  });
});

describe('placement', () => {
  it('places the new components where the cahier des charges says', () => {
    expect(SURFACE_ALLOWED.folderDeparture).toEqual(['faceNote', 'pageTitle', 'expeditionChoice', 'numberedList']);
    expect(SURFACE_ALLOWED.locationRecto).toContain('lockNotice');
    expect(SURFACE_ALLOWED.locationVerso).toContain('shop');
    expect(SURFACE_ALLOWED.folderDefeat).toContain('rulesBox');
    expect(SURFACE_ALLOWED.eventFace).toContain('faceLink');
    expect(allowedTypes('dayFace', { type: 'step' } as Block)).toEqual(expect.arrayContaining(['numberedList', 'faceLink']));
  });
});
