import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { createBlock, stepNumbers } from '../src/model/pack';
import { keyword, rich, testTag } from '../src/model/richtext';
import type { Block } from '../src/model/types';
import { BlockView } from '../src/render/Blocks';
import { RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { examplePack } from '../src/samples/creuxval-day1';

const html = (block: Block, numbers = new Map<string, number>()) =>
  renderToString(
    <RenderContext.Provider value={{ numbers, resolveAsset: () => undefined }}>
      <BlockView block={block} />
    </RenderContext.Provider>,
  )
    .replace(/ data-block-id="[^"]*"/g, '')
    .replace(/<!--.*?-->/g, '');

const text = (s: string) => s.replace(/<[^>]+>/g, '');

describe('day header', () => {
  it('follows the prototype for every combination', () => {
    expect(text(html(createBlock('dayHeader', { day: 1, defeatSymbol: '●' })))).toBe('Jour 1 0 PV : encart ●');
    expect(text(html(createBlock('dayHeader', { day: 7, environmentIcon: '◐', environmentName: 'Obscur', defeatSymbol: '■' })))).toBe(
      'Jour 7 · ◐ Obscur 0 PV : encart ■',
    );
    expect(
      text(html(createBlock('dayHeader', { day: 2, subtitle: 'Les galeries hautes', environmentIcon: '◐', environmentName: 'Obscur', defeatSymbol: '◆' }))),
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

  it('puts a bold label before choice options', () => {
    const c = createBlock('choice', { prompt: [], passOption: [], options: [{ label: 'Le wagonnet', text: rich('texte') }] });
    expect(html(c)).toContain('<li><b>Le wagonnet</b> : <span>texte</span></li>');
  });

  it('groups « l’un ou l’autre » night rows and lists quest rows last', () => {
    const n = createBlock('nightList', {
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

describe('example pack (day 1)', () => {
  it('numbers its steps §1 to §5 and prints the folios', () => {
    const pack = examplePack();
    const numbers = stepNumbers(pack);
    expect([...numbers.values()]).toEqual([1, 2, 3, 4, 5]);
    const sheet = pack.sheets[0];
    const faces = sheet.faces.map((_, i) =>
      renderToString(
        <RenderContext.Provider value={{ numbers, resolveAsset: () => undefined }}>
          <Face sheet={sheet} faceIndex={i} />
        </RenderContext.Provider>,
      ),
    );
    expect(faces.map((f) => f.match(/class="folio">([^<]*)</)![1])).toEqual(['Face 1', 'Face 2', 'Face 3', 'Face 4']);
  });

});
