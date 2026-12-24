import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { emptyData } from '../src/model/data';
import { createBlock, defaultNightRows, stepNumbers } from '../src/model/pack';
import { defeatBadge, envBadge, keyword, rich, stepRef, testTag } from '../src/model/richtext';
import type { Block, Pack, PackData } from '../src/model/types';
import { BlockView } from '../src/render/Blocks';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { examplePack } from '../src/samples/creuxval/pack';

const DATA: PackData = {
  ...emptyData(),
  environments: [{ id: 'env', name: 'Obscur', icon: '◐', rule: '' }],
  landmarks: [{ id: 'lm', name: 'Pompe réparée', reminder: 'Rappel.', removable: false }],
  tracks: [{ id: 'tr', name: 'Compte à rebours', boxes: 5, countdown: true }],
};

const SHEET = { number: 1, numberLabel: 'Pack 1', title: 'Le chant sous Creuxval', synopsis: 'Synopsis.', techSheet: '7 jours · 5 feuilles', days: 7 };

const html = (block: Block, numbers = new Map<string, number>(), data = DATA) =>
  renderToString(
    <RenderContext.Provider value={{ numbers, data, nightRows: defaultNightRows(), pack: SHEET, resolveAsset: () => undefined }}>
      <BlockView block={block} />
    </RenderContext.Provider>,
  )
    .replace(/ data-block-id="[^"]*"/g, '')
    .replace(/<!--.*?-->/g, '');

const text = (s: string) => s.replace(/<[^>]+>/g, '');

describe('day header', () => {
  it('follows the prototype for every combination', () => {
    expect(text(html(createBlock('dayHeader', { day: 1, defeatSymbol: '●' })))).toBe('Jour 1 0 PV : encart ●');
    expect(text(html(createBlock('dayHeader', { day: 7, environment: 'env', defeatSymbol: '■' })))).toBe(
      'Jour 7 · ◐ Obscur 0 PV : encart ■',
    );
    expect(
      text(html(createBlock('dayHeader', { day: 2, subtitle: 'Les galeries hautes', environment: 'env', defeatSymbol: '◆' }))),
    ).toBe('Jour 2 · Les galeries hautes ◐ Obscur 0 PV : encart ◆');
    expect(text(html(createBlock('dayHeader', { day: 5, subtitle: 'Le fond', defeatSymbol: '▲' })))).toBe('Jour 5 · Le fond 0 PV : encart ▲');
  });
});

describe('components', () => {
  it('renders inline components in rich text', () => {
    const p = createBlock('paragraph', { text: rich('Coche ', keyword('Ami'), ' : ', testTag('Force', 8)) });
    expect(html(p)).toBe('<p><span>Coche </span><span class="keyword">Ami</span><span> : </span><span class="test-tag">Test Force ND 8</span></p>');
  });

  it('numbers a step from the pack', () => {
    const step = createBlock('step', { title: 'Le seuil' });
    expect(html(step, new Map([[step.id, 5]]))).toBe('<div class="step"><b class="step-number">5</b><h3 class="step-title">Le seuil</h3></div>');
  });

  it('puts a box and a bold label before choice options', () => {
    const c = createBlock('choice', { prompt: [], passOption: rich('Rien.'), options: [{ label: 'Le wagonnet', text: rich('texte') }] });
    expect(html(c)).toContain('<li><i class="choice-box"></i><b>Le wagonnet</b> : <span>texte</span></li>');
    expect(html(c)).toContain('<li><i class="choice-box"></i><span>Rien.</span></li>');
  });

  it('gives every card of a card choice a box', () => {
    const c = createBlock('cardChoice');
    expect(html(c).match(/class="choice-box"/g)).toHaveLength(2);
  });

  it('groups « l’un ou l’autre » night rows and lists quest rows last', () => {
    const n = createBlock('nightList', {
      common: false,
      questTitle: 'quête de Joris',
      rows: [
        { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
        { action: 'Fouillé', status: 'either', effect: '1 case', quest: true },
        { action: 'Pas fouillé', status: 'either', effect: '2 cases', quest: true },
      ],
    });
    const out = html(n);
    expect(out.indexOf('Si quête de Joris :')).toBeGreaterThan(out.indexOf('Journée'));
    expect(out.match(/class="night-pair"/g)).toHaveLength(1);
  });
});

describe('lot 2 components', () => {
  it('reads linked inline components from the pack data', () => {
    const step = createBlock('step', { title: 'Le seuil' });
    const p = createBlock('paragraph', {
      text: rich('Si tu as ', keyword('Ancien nom', { kind: 'landmark', id: 'lm' }), ' ', envBadge('env'), ' ', defeatBadge('◆'), ' (', stepRef(step.id), ')'),
    });
    expect(text(html(p, new Map([[step.id, 19]])))).toBe('Si tu as Pompe réparée ◐ Obscur 0 PV : encart ◆ (§19)');
  });

  it('keeps the label of a free keyword, and of a keyword whose target is gone', () => {
    const p = createBlock('paragraph', { text: rich(keyword('Promesse'), ' ', keyword('Disparu', { kind: 'landmark', id: 'nope' })) });
    expect(text(html(p))).toBe('Promesse Disparu');
  });

  it('starts a night list with the common rows when asked', () => {
    const n = createBlock('nightList', { common: true, questTitle: '', rows: [] });
    expect(text(html(n))).toContain('Journée');
    expect(text(html(createBlock('nightList', { common: false, questTitle: '', rows: [] })))).not.toContain('Journée');
  });

  it('renders an enemy in the fixed order, side tracks before the intent table', () => {
    const e = createBlock('enemy', { name: 'Rampeur', hp: 8, preparation: [rich('Prépa.')] });
    e.children = [createBlock('track', { label: 'Berceuse', boxes: 3 })];
    const out = html(e);
    expect(out.match(/class="track-box"/g)).toHaveLength(11);
    const order = ['Rampeur', 'PV', 'Prépa.', 'Ton attaque', 'Berceuse :', 'Son intention'].map((w) => out.indexOf(w));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('takes boxes and style of a linked track', () => {
    const t = createBlock('track', { track: 'tr', label: '', boxes: 2, countdown: false });
    const out = html(t);
    expect(out).toContain('track track--countdown');
    expect(out.match(/class="track-box"/g)).toHaveLength(5);
    expect(text(out)).toBe('Compte à rebours');
  });

  it('prints a checkbox with the landmark name and reminder', () => {
    const c = createBlock('checkbox', { ref: { kind: 'landmark', id: 'lm' }, label: '', reminder: '' });
    expect(text(html(c))).toBe('Pompe réparéeRappel.');
  });

  it('writes « (sur N) » after a counter with a maximum', () => {
    expect(text(html(createBlock('counter', { label: 'Plaques', start: 0, max: 3 })))).toBe('Plaques (sur 3)0');
  });

  it('writes a rule with its bold term, or a free line', () => {
    const r = createBlock('rulesBox', { rules: [{ term: rich('Test'), text: rich('2d6.') }, { term: [], text: rich('Ligne libre.') }] });
    expect(html(r)).toContain('<p><b><span>Test</span></b> : <span>2d6.</span></p><p><span>Ligne libre.</span></p>');
  });
});

describe('example pack (Creuxval in full)', () => {
  const pack: Pack = examplePack();
  const numbers = stepNumbers(pack);
  const render = (sheet: Pack['sheets'][number], i: number) =>
    renderToString(
      <RenderContext.Provider value={{ numbers, data: pack.data, nightRows: pack.nightRows, pack: packSheetOf(pack), resolveAsset: () => undefined }}>
        <Face sheet={sheet} faceIndex={i} />
      </RenderContext.Provider>,
    );

  it('numbers its steps §1 to §19 in reading order, the review face last', () => {
    expect([...numbers.values()]).toEqual([...Array(20).keys()].slice(1));
    // Épilogue and Récompenses close day 7; « Faire son sac », common to the packs, is on the review face.
    const day7 = pack.sheets[4].faces[1].blocks.filter((b) => b.type === 'step');
    expect(day7.map((b) => b.type === 'step' && `${numbers.get(b.id)} ${b.params.title}`)).toEqual(['17 Épilogue', '18 Récompenses']);
    const review = pack.folder.faces[2].blocks.filter((b) => b.type === 'step');
    expect(review.map((b) => b.type === 'step' && `${numbers.get(b.id)} ${b.params.title}`)).toEqual(['19 Faire son sac']);
  });

  it("has the 7 days and the quest flap; the creation sheet is the game's", () => {
    expect(pack.sheets.map((s) => s.role)).toEqual(['day', 'day', 'day', 'day', 'day']);
    expect(render(pack.creationSheet, 0)).toContain('Choisis ton trait');
    expect(pack.sheets.flatMap((s) => s.days)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pack.questFlap.faces[0].blocks.length).toBeGreaterThan(20);
  });

  it('prints the folios, and no folio on the flap', () => {
    const faces = pack.sheets[0].faces.map((_, i) => render(pack.sheets[0], i));
    expect(faces.map((f) => f.match(/class="folio">([^<]*)</)![1])).toEqual(['Face 1', 'Face 2', 'Face 3', 'Face 4']);
    const flap = render(pack.questFlap, 0);
    expect(flap).not.toContain('class="folio"');
    expect(flap).toContain('<h2 class="flap-title">Quêtes</h2>');
  });

  it('breaks no placement rule', async () => {
    const { checkFace, surfaceOf } = await import('../src/model/placement');
    const { allSheets } = await import('../src/model/pack');
    const issues = allSheets(pack).flatMap((s) => s.faces.flatMap((f, i) => checkFace(f, surfaceOf(s, i))));
    expect(issues).toEqual([]);
  });

});
