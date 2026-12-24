import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { serialize } from '../src/model/file';
import { stepNumbers } from '../src/model/pack';
import { embedJson, readEmbedded } from '../src/player/embed';
import { playerViews } from '../src/player/Player';
import { packSheetOf, RenderContext, type PlayValue } from '../src/render/context';
import { Face } from '../src/render/Face';
import { examplePack } from '../src/samples/creuxval/pack';

const pack = examplePack();

describe('web export', () => {
  it('embeds the pack safely in a <script> element and reads it back', () => {
    const p = examplePack();
    p.title = 'Titre </script><script>alert(1)</script>';
    const text = embedJson({ file: serialize(p), characterFlap: p.characterFlap });
    expect(text).not.toContain('</script');
    const back = readEmbedded(text)!;
    expect(JSON.parse(back.file!).pack.title).toBe(p.title);
    expect(back.characterFlap.faces).toHaveLength(1);
    expect(readEmbedded('')).toBeUndefined();
  });

  it('reads the views in order: the common creation sheet, cover, sheets, then the chemise', () => {
    const views = playerViews(pack).map((v) => v.label);
    expect(views.slice(0, 4)).toEqual(['Création · Recto', 'Création · Verso', 'Chemise · Couverture', 'Jour 1 · Face 1']);
    expect(views.slice(-3)).toEqual(['Chemise · Défaite', 'Chemise · Bilan', 'Chemise · Dos']);
    expect(views).toContain('Jour 1 · Faces 2–3');
  });
});

describe('test mode rendering', () => {
  const render = (values: Record<string, PlayValue> | undefined, sheet = pack.sheets[0], face = 0) =>
    renderToString(
      <RenderContext.Provider
        value={{
          numbers: stepNumbers(pack),
          data: pack.data,
          nightRows: pack.nightRows,
          pack: packSheetOf(pack),
          resolveAsset: () => undefined,
          play: values && { get: (k) => values[k], set: () => {} },
        }}
      >
        <Face sheet={sheet} faceIndex={face} />
      </RenderContext.Provider>,
    );

  it('paper rendering has no player markup', () => {
    expect(render(undefined)).not.toContain('role="checkbox"');
  });

  it('boxes become checkboxes, ticked from the play state', () => {
    const choice = pack.sheets[0].faces[0].blocks.flatMap((b) => [b, ...(b.children ?? [])]).find((b) => b.type === 'choice')!;
    const html = render({ [`choice:${choice.id}:0`]: true });
    expect(html.match(/role="checkbox"/g)!.length).toBeGreaterThanOrEqual(3);
    expect(html).toContain('aria-checked="true"');
  });

  it('counters get − and + and show the played value', () => {
    const html = render({ 'res:game:or': 5 }, pack.characterFlap, 0);
    expect(html).toContain('class="play-step"');
    expect(html).toMatch(/Or<\/span><span class="counter-play">.*?<span class="counter-value"[^>]*>5</);
  });
});

import { columnWidthMm, faceSizeMm, FORMATS } from '../src/config/formats';

describe('quest flap: A5 landscape, one box per day', () => {
  it('is an A5 landscape page in three columns, whatever the format', () => {
    for (const f of [FORMATS.A4, FORMATS.A5]) expect(faceSizeMm(f, 'quest')).toEqual({ widthMm: 210, heightMm: 148 });
    expect(columnWidthMm(FORMATS.A4, 'quest')).toBe(58);
  });

  it('shows one numbered box per day of the pack, without the main quest steps', () => {
    const html = renderToString(
      <RenderContext.Provider value={{ numbers: stepNumbers(pack), data: pack.data, nightRows: pack.nightRows, pack: packSheetOf(pack), resolveAsset: () => undefined }}>
        <Face sheet={pack.questFlap} faceIndex={0} />
      </RenderContext.Provider>,
    );
    expect(html).toContain('face--quest');
    const days = /<div class="track track--numbered">(.*?)<\/div>/.exec(html)![1];
    expect(days.match(/class="track-box"/g)).toHaveLength(7);
    expect(days).toContain('<span>7</span>');
    expect(html).not.toContain('Entrer dans la mine');
    expect(html).not.toContain('Jour en cours');
  });
});

import { parse as parseFile } from '../src/model/file';
import { createBlock } from '../src/model/pack';
import { allowedTypes } from '../src/model/placement';

describe('day track and column break', () => {
  it('the days are a declared track, one numbered box per day', () => {
    const days = pack.data.tracks.find((t) => t.perDay)!;
    expect(days.name).toBe('Jours');
    const block = pack.questFlap.faces[0].blocks.find((b) => b.type === 'track' && b.params.track === days.id);
    expect(block).toBeDefined();
  });

  it('a free « une case par jour » track of an earlier file becomes the declared track', () => {
    const p = examplePack();
    p.data.tracks = p.data.tracks.filter((t) => !t.perDay);
    const old = createBlock('track', { track: '', label: 'Jours', boxes: 7, countdown: false });
    (old.params as Record<string, unknown>).perDay = true;
    p.questFlap.faces[0].blocks = [old];
    const back = parseFile(serialize(p)).pack;
    const days = back.data.tracks.find((t) => t.perDay)!;
    expect(days).toMatchObject({ name: 'Jours', perDay: true });
    const track = back.questFlap.faces[0].blocks[0];
    expect(track.type === 'track' && track.params.track).toBe(days.id);
    expect('perDay' in track.params).toBe(false);
  });

  it('a column break is allowed on the flaps only, and prints nothing', () => {
    expect(allowedTypes('questFlap')).toContain('columnBreak');
    expect(allowedTypes('characterFlap')).toContain('columnBreak');
    expect(allowedTypes('dayFace')).not.toContain('columnBreak');
    const p = examplePack();
    const br = createBlock('columnBreak');
    p.questFlap.faces[0].blocks.splice(3, 0, br);
    const html = renderToString(
      <RenderContext.Provider value={{ numbers: stepNumbers(p), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined }}>
        <Face sheet={p.questFlap} faceIndex={0} />
      </RenderContext.Provider>,
    );
    expect(html).toContain(`<div class="column-break" data-block-id="${br.id}"></div>`);
  });
});
