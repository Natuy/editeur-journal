import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildStepMap, ofName, type MapCell } from '../src/model/stepmap';
import { examplePack } from '../src/samples/creuxval/pack';

/** COLS and ROWS of the prototype's map, read from its script. */
function prototypeMap(): { cols: [number, string, string, number][]; rows: ([string] | [string, Record<number, string>])[] } {
  const html = readFileSync('docs/prototype/creuxval.html', 'utf8');
  const start = html.indexOf('const COLS=');
  const end = html.indexOf('{\n  const days=', start);
  return new Function(`${html.slice(start, end)}; return { cols: COLS, rows: ROWS };`)();
}

/** A cell as the prototype writes it: g, c, r, gc, f:+1, c:Ver, ND 8. */
function code(cell: MapCell): string {
  if (cell.kind === 'mark') return { gives: 'g', consumes: 'c', requires: 'r', both: 'gc' }[cell.mark];
  return cell.style === 'quantity' ? `f:${cell.text}` : cell.style === 'combat' ? `c:${cell.text}` : cell.text;
}

describe('step map', () => {
  const map = buildStepMap(examplePack());
  const proto = prototypeMap();

  it('French « de » before a name', () => {
    expect(ofName('Force')).toBe('de Force');
    expect(ofName('Agilité')).toBe("d'Agilité");
    expect(ofName('Le silence de Creuxval')).toBe('du silence de Creuxval');
    expect(ofName('Les nids')).toBe('des nids');
    expect(ofName('La mine')).toBe('de la mine');
  });

  it('has one column per step, grouped by day as in the prototype', () => {
    // The creation sheet (§0) is common to all packs, apart from this one.
    // The prototype's §17 « Épilogue et récompenses » is §17 and §18 here, on
    // the Jour 7 verso; « Faire son sac » is §19, on the review face.
    expect(map.columns.map((c) => c.number)).toEqual([...Array(20).keys()].slice(1));
    const groups = map.columns.map((c) => c.group);
    expect(groups.slice(0, 16)).toEqual(proto.cols.slice(1, 17).map((c) => c[1]));
    expect(groups.slice(16)).toEqual(['Jour 7', 'Jour 7', 'Bilan']);
  });

  it('matches the prototype map, row by row', () => {
    // Known differences, by design: names of the game data, dice and combat chips.
    const LABELS: Record<string, string> = { 'Charges de torche': 'Charges de la torche' };
    const DICE: Record<string, string> = { rumeur: '1d6', Joris: '1d6', poudre: '1d6', '×3': '1d6' };
    const COMBAT: Record<string, string> = { 'c:Ver': 'c:Ver-Chantre' };
    const ours = new Map(map.groups.flatMap((g) => g.rows.map((r) => [r.label, { group: g.title, row: r }] as const)));
    const byNumber = new Map(map.columns.map((c) => [c.number, c.stepId]));
    let group = '';
    const seen: string[] = [];
    for (const r of proto.rows) {
      if (r.length === 1) {
        group = r[0];
        continue;
      }
      const label = LABELS[r[0]] ?? r[0];
      const found = ours.get(label);
      expect(found, label).toBeDefined();
      expect(found!.group, label).toBe(group);
      seen.push(label);
      const got: Record<number, string> = {};
      for (let n = 0; n < 20; n++) {
        const cell = found!.row.cells.get(byNumber.get(n)!);
        if (!cell) continue;
        const col = Math.min(n, 17); // §17–§19 → the prototype's §17
        const c = code(cell);
        got[col] = got[col] && got[col] !== c ? `${got[col]}+${c}` : c;
      }
      const want: Record<string, string> = Object.fromEntries(Object.entries(r[1]).map(([k, v]) => [k, DICE[v] ?? COMBAT[v] ?? v]));
      // Decided against the prototype: the creation sheet, which gives the pickaxe, is not in the pack.
      delete want[0];
      // Decided against the prototype: the +2 of a searched gallery is written on the night list, which counts it. The steps no longer repeat it.
      if (label === 'Fatigue') {
        Object.assign(want, { 6: 'f:+2', 7: 'f:+2' });
        delete want[8];
      }
      expect(got, label).toEqual(want);
    }
    // No row the prototype does not have.
    expect([...ours.keys()].sort()).toEqual(seen.sort());
    // Groups in the prototype's order.
    expect(map.groups.map((g) => g.title)).toEqual(proto.rows.filter((r) => r.length === 1).map((r) => r[0]));
  });
});

import { runChecks } from '../src/model/checks';

describe('checks on the example', () => {
  it('Creuxval has no error and no warning', () => {
    expect(runChecks(examplePack()).map((i) => `${i.where} : ${i.message}`)).toEqual([]);
  });
});

import { createBlock } from '../src/model/pack';
import { stepRef } from '../src/model/richtext';
import type { Block, Pack } from '../src/model/types';

function blocksOf(pack: Pack): Block[] {
  const out: Block[] = [];
  const go = (b: Block) => (out.push(b), b.children?.forEach(go));
  for (const s of [...pack.sheets, pack.folder, pack.questFlap]) s.faces.forEach((f) => f.blocks.forEach(go));
  return out;
}
const messages = (pack: Pack, overflow?: Parameters<typeof runChecks>[1]) => runChecks(pack, overflow).map((i) => `${i.level} ${i.where} : ${i.message}`);

describe('each check', () => {
  it('overflowing face: error on that face', () => {
    const pack = examplePack();
    const face = pack.sheets[0].faces[3];
    const issues = runChecks(pack, new Map([[face.id, { fits: false, usedMm: 300, availableMm: 260, overflowMm: 40 }]]));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ level: 'error', sheetId: pack.sheets[0].id, faceIndex: 3, where: 'Jour 1 · Face 4' });
    expect(issues[0].message).toContain('dépasse de 40');
  });

  it('removed landmark: every keyword, checkbox and effect on it is an error', () => {
    const pack = examplePack();
    const nid = pack.data.landmarks.find((l) => l.name === 'Nid alerté')!;
    pack.data.landmarks = pack.data.landmarks.filter((l) => l !== nid);
    const m = messages(pack);
    expect(m.some((x) => x.includes('Mot-clé'.toLowerCase()) && x.includes('Nid alerté'))).toBe(true);
    expect(m.some((x) => x.startsWith('error Jours 2–4 · Face 2 · §7') && x.includes('Un effet vise un élément supprimé'))).toBe(true);
    expect(m.every((x) => x.startsWith('error'))).toBe(true);
  });

  it('step reference to a removed step', () => {
    const pack = examplePack();
    const para = createBlock('paragraph', { text: [stepRef('gone')] });
    pack.sheets[0].faces[0].blocks.push(para);
    const issues = runChecks(pack);
    expect(issues).toMatchObject([{ level: 'error', blockId: para.id, message: "Un renvoi d'étape vise une étape supprimée." }]);
  });

  it('day without end banner or header', () => {
    const pack = examplePack();
    const day1 = pack.sheets[0];
    day1.faces.forEach((f) => (f.blocks = f.blocks.filter((b) => b.type !== 'endBanner')));
    pack.sheets[1].faces[1].blocks = pack.sheets[1].faces[1].blocks.filter((b) => b.type !== 'dayHeader');
    // Without its header, the banner of day 3 reads as day 2's: day 3 has none.
    // The renvois to day 3 (§2, banner « Fin du jour 3 ») point nowhere.
    expect(messages(pack)).toEqual([
      "error Jour 1 · Face 2 · §2 : Un renvoi de jour vise un en-tête de jour supprimé.",
      "error Jours 2–4 · Face 2 : Un renvoi de jour vise un en-tête de jour supprimé.",
      "error Jour 1 · Face 1 : Le jour 1 n'a pas de bandeau de fin.",
      "error Jours 2–4 · Face 1 : Le jour 3 n'a pas d'en-tête de jour.",
      "error Jours 2–4 · Face 1 : Le jour 3 n'a pas de bandeau de fin.",
    ]);
  });

  it('defeat badge with no encart', () => {
    const pack = examplePack();
    pack.data.defeats = pack.data.defeats.filter((d) => d.symbol !== '▲');
    const m = messages(pack);
    // Day 5 and day 6 headers, and the defeat box of the chemise that showed it.
    expect(m.filter((x) => x.includes('▲ renvoie à un encart absent'))).toHaveLength(2);
    expect(m.some((x) => x.includes("L'encart de défaite ne vise aucun encart"))).toBe(true);
  });

  it('echo line without attribution', () => {
    const pack = examplePack();
    const rewards = blocksOf(pack).find((b) => b.type === 'step' && b.params.title === 'Récompenses')!;
    const joris = pack.data.echoes.find((e) => e.subject === 'Joris')!;
    rewards.effects = rewards.effects!.filter((e) => e.target.id !== joris.id);
    expect(messages(pack)).toEqual([
      "warning Chemise · Dos : L'écho « Joris » n'a pas de règle d'attribution (effet « Donne » sur cet écho, dans les Récompenses par exemple).",
    ]);
  });

  it('landmark tested before it is obtained, or never tested', () => {
    const pack = examplePack();
    const blocks = blocksOf(pack);
    const rampe = blocks.find((b) => b.type === 'step' && b.params.title === 'La rampe')!;
    const nid = pack.data.landmarks.find((l) => l.name === 'Nid alerté')!;
    rampe.effects!.push({ verb: 'requires', target: { kind: 'landmark', id: nid.id }, quantity: '', certainty: 'possible' });
    pack.data.landmarks.push({ id: 'lm-new', name: 'Clé rouillée', reminder: '', removable: false });
    rampe.effects!.push({ verb: 'gives', target: { kind: 'landmark', id: 'lm-new' }, quantity: '', certainty: 'possible' });
    expect(messages(pack)).toEqual([
      "warning Jours 2–4 · Face 1 · §6 : Le repère « Nid alerté » est testé avant d'avoir pu être obtenu.",
      'warning Jours 2–4 · Face 1 · §6 : Le repère « Clé rouillée » est obtenu mais jamais testé.',
    ]);
  });

  it('recto sending to its own verso', () => {
    const pack = examplePack();
    const day5 = pack.sheets[2];
    const step = createBlock('step', { title: 'Au verso' });
    day5.faces[1].blocks.push(step);
    day5.faces[0].blocks.push(createBlock('paragraph', { text: [stepRef(step.id)] }));
    expect(messages(pack)).toEqual(['warning Jour 5 · Recto : Le recto renvoie à §12, sur son propre verso : le joueur en verra le contenu.']);
  });

  it('resource below zero on a possible path', () => {
    const pack = examplePack();
    const rampe = blocksOf(pack).find((b) => b.type === 'step' && b.params.title === 'La rampe')!;
    // Rations: 2 at the start; gains before are only possible.
    rampe.effects!.push({ verb: 'consumes', target: { kind: 'resource', id: 'game:rations' }, quantity: '3', certainty: 'always' });
    expect(messages(pack)).toEqual(['warning Jours 2–4 · Face 1 · §6 : « Rations » peut passer sous zéro ici (2 au pire, −3).']);
  });
});
