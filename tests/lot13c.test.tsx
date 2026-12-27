/** Lot 13c: fonts, frames, boxes and logo of a universe. Creuxval does not change. */
import { readFileSync } from 'node:fs';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { LOGO, PRINT } from '../src/config/formats';
import { logoResolution, logoScale, svgSize } from '../src/editor/logo';
import { fingerprint } from '../src/editor/universeSaves';
import { withoutFonts } from '../src/export/web';
import { parse, serialize } from '../src/model/file';
import { defaultGame, newGame, parseGame, serializeGame } from '../src/model/game';
import { createPack } from '../src/model/pack';
import type { Logo, Pack, Sheet } from '../src/model/types';
import { BOXES, completeUniverse, defaultUniverse, FONTS, FRAMES, logoWidthMm, lookVars, savedUniverse, type FontId } from '../src/model/universe';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';

const LOGO_IMAGE: Logo = { image: 'data:image/png;base64,AAAA', width: 900, height: 300 };

function shipPack(): Pack {
  const game = newGame('Le Convoi', defaultGame());
  Object.assign(game.universe.look, { font: 'typewriter', frames: 'cut', boxes: 'round', logo: LOGO_IMAGE });
  const p = createPack();
  return { ...p, characterFlap: game.characterFlap, creationSheet: game.creationSheet, data: { ...p.data, universe: game.universe, player: game.player } };
}

const face = (p: Pack, sheet: Sheet, i = 0) =>
  renderToString(
    <RenderContext.Provider value={{ numbers: new Map(), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined }}>
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );

describe('Creuxval', () => {
  it('has none of the new settings, in its files as on its pages', () => {
    expect(Object.keys(defaultUniverse().look)).toEqual(['colors', 'font']);
    expect(Object.keys(JSON.parse(serializeGame(defaultGame())).game.universe.look)).toEqual(['colors', 'font']);
    const p = createPack();
    expect(savedUniverse(p.data.universe)).toBeUndefined();
    expect(face(p, p.folder)).not.toMatch(/data-frames|data-boxes|class="logo"/);
  });

  it('is the same again once a setting is put back', () => {
    const changed = defaultGame();
    Object.assign(changed.universe.look, { frames: undefined, boxes: undefined, logo: undefined });
    expect(savedUniverse(changed.universe)).toBeUndefined();
    expect(fingerprint(changed)).toBe(fingerprint(defaultGame()));
  });
});

describe('The look of a universe', () => {
  it('goes with its game file and with a pack opened alone', () => {
    const p = shipPack();
    const { look } = p.data.universe;
    const game = { ...newGame('Le Convoi', defaultGame()), universe: p.data.universe };
    expect(parseGame(serializeGame(game)).universe.look).toEqual(look);
    expect(parse(serialize(p)).pack.data.universe.look).toEqual(look);
  });

  it('ignores what it cannot read, and an image that is not in the file', () => {
    const read = (look: object) => completeUniverse({ id: 'x', name: 'X', look }).look;
    expect(read({ font: 'gothic', frames: 'wavy', boxes: 3, logo: { ...LOGO_IMAGE, image: 'https://exemple.fr/logo.png' } })).toEqual(defaultUniverse().look);
    expect(read({ logo: { ...LOGO_IMAGE, height: 0 } })).toEqual(defaultUniverse().look);
    expect(read({ logo: LOGO_IMAGE }).logo).toEqual(LOGO_IMAGE);
  });

  it('is told to the faces', () => {
    const p = shipPack();
    const html = face(p, p.folder);
    expect(html).toContain('data-frames="cut"');
    expect(html).toContain('data-boxes="round"');
    expect(lookVars(p.data)).toMatchObject({ '--font-text': "'Courier Prime'", '--font-title': "'Special Elite'" });
  });
});

describe('Fonts', () => {
  const families = (file: string) => readFileSync(file, 'utf8');
  it('are all shipped with the editor and with the web version', () => {
    for (const { text, title } of Object.values(FONTS))
      for (const family of [text, title]) {
        const name = `@fontsource/${family.toLowerCase().replace(/ /g, '-')}/`;
        expect(families('src/main.ts')).toContain(name);
        expect(families('src/player/main.tsx')).toContain(name);
      }
  });

  it('only that of the universe, and that of the page around, go in a web export', () => {
    const all = Object.values(FONTS).flatMap((f) => [f.text, f.title]);
    const css = all.map((f) => `@font-face{font-family:${f};src:url(x)}`).join('');
    const kept = withoutFonts(css, 'round' as FontId);
    expect(all.filter((f) => kept.includes(`font-family:${f};`))).toEqual(['Alegreya Sans', 'Alegreya SC', 'Nunito', 'Baloo 2']);
  });
});

describe('Shapes', () => {
  const css = readFileSync('src/styles/components.css', 'utf8');
  it('each setting has its rules, and a countdown keeps its boxes', () => {
    for (const f of Object.keys(FRAMES).filter(Boolean)) expect(css).toContain(`.face[data-frames='${f}']`);
    for (const b of Object.keys(BOXES).filter(Boolean)) {
      const rule = css.slice(css.indexOf(`.face[data-boxes='${b}']`)).split('}')[0];
      expect(rule).toContain('.track:not(.track--countdown) > .track-box');
    }
  });
});

describe('The logo', () => {
  it('is above the pack number on the cover, and at the top of the creation sheet; nowhere else', () => {
    const p = shipPack();
    const cover = face(p, p.folder);
    expect(cover.indexOf('class="logo"')).toBeGreaterThan(cover.indexOf('face-note'));
    expect(cover.indexOf('class="logo"')).toBeLessThan(cover.indexOf('pack-number'));
    expect(cover.match(/class="logo"/g)).toHaveLength(1);
    const creation = face(p, p.creationSheet);
    expect(creation.indexOf('class="logo"')).toBeLessThan(creation.indexOf('<h2'));
    for (const html of [face(p, p.creationSheet, 1), ...[1, 2, 3].map((i) => face(p, p.folder, i)), face(p, p.characterFlap), face(p, p.questFlap), face(p, p.sheets[0])]) expect(html).not.toContain('class="logo"');
  });

  it('comes first on a cover without a pack number, or without any component', () => {
    const p = shipPack();
    p.folder.faces[0].blocks = p.folder.faces[0].blocks.filter((b) => b.type === 'pageTitle');
    expect(face(p, p.folder).indexOf('class="logo"')).toBeLessThan(face(p, p.folder).indexOf('<h2'));
    p.folder.faces[0].blocks = [];
    expect(face(p, p.folder)).toContain('class="logo"');
  });

  it('keeps its proportions in the room it is given', () => {
    expect(logoWidthMm({ width: 1000, height: 100 })).toBe(LOGO.maxWidthMm);
    expect(logoWidthMm({ width: 100, height: 100 })).toBe(LOGO.maxHeightMm);
  });

  it('is brought down to what print needs, never below, and a small one is reported', () => {
    for (const [w, h] of [[6000, 1000], [4000, 4000], [945, 200]]) {
      const width = Math.ceil(w * logoScale(w, h));
      expect(width).toBeLessThan(1000);
      expect(logoResolution({ image: 'data:image/png;base64,', width, height: (h * width) / w })!.dpi).toBeGreaterThanOrEqual(PRINT.minDpi - 0.5);
    }
    expect(logoScale(200, 100)).toBe(1);
    expect(logoResolution({ image: 'data:image/png;base64,', width: 200, height: 100 })!.ok).toBe(false);
    expect(logoResolution({ image: 'data:image/svg+xml;base64,', width: 20, height: 10 })).toBeUndefined();
  });

  it('reads the size of a drawing', () => {
    expect(svgSize('<svg viewBox="0 0 300 90" width="10">')).toEqual({ width: 300, height: 90 });
    expect(svgSize(`<?xml version="1.0"?><svg xmlns='x' width='40mm' height='20mm'>`)).toEqual({ width: 40, height: 20 });
    expect(svgSize('<svg stroke-width="3" width="100%" height="100%">')).toBeUndefined();
  });
});
