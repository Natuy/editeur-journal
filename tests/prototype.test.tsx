/**
 * The prototypes and the example packs say the same thing, page by page and
 * in the same order. A deliberate change of one goes with the other.
 */
import { readFileSync } from 'node:fs';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { campaignIndex } from '../src/model/campaign';
import { faceDirectory } from '../src/model/hub';
import { refNumbers } from '../src/model/refs';
import type { Pack } from '../src/model/types';
import { playerViews } from '../src/player/Player';
import { packSheetOf, RenderContext, type RenderContextValue } from '../src/render/context';
import { Face } from '../src/render/Face';
import { gueNoirPack } from '../src/samples/campaign/guenoir';
import { salicornePack } from '../src/samples/campaign/salicorne';
import { varletPack } from '../src/samples/campaign/varlet';
import { examplePack } from '../src/samples/creuxval/pack';

const PACKS: Record<string, Pack> = { cx: examplePack(), sa: salicornePack(), gn: gueNoirPack(), va: varletPack() };
const campaign = campaignIndex('La route du sel', Object.values(PACKS));

/** The html without the elements that match: buttons, night lists (written by a script in the prototype), examples of free text. */
function without(html: string, open: RegExp): string {
  for (let m = open.exec(html); m; m = open.exec(html)) {
    const tag = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, 'g');
    tag.lastIndex = m.index;
    let depth = 0;
    for (let t = tag.exec(html); t; t = tag.exec(html)) if (!(depth += t[1] ? -1 : 1)) break;
    html = html.slice(0, m.index) + html.slice(tag.lastIndex);
  }
  return html;
}

const SKIPPED = [/<(button)\b/, /<(svg)\b/, /<(textarea)\b/, /<(\w+)[^>]* class="(?:link|mini-button|night-list|free-text)\b[^"]*"/];

/** Letters and signs only: spaces are laid out differently. */
const letters = (html: string) =>
  SKIPPED.reduce(without, html)
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, '');

function prototypePages(file: string, packId: string): string[] {
  const html = readFileSync(`docs/prototype/${file}.html`, 'utf8');
  return [...html.matchAll(/<section class="view[^>]*>.*?<\/section>/gs)]
    .filter(([s]) => ['jeu', packId].includes(/^<section[^>]* data-pack="(\w+)"/.exec(s)?.[1] ?? 'cx'))
    .flatMap(([s]) => [...s.matchAll(/<article.*?<\/article>/gs)].map(([page]) => letters(page)));
}

function editorPages(pack: Pack): string[] {
  const value: RenderContextValue = {
    numbers: refNumbers(pack),
    data: pack.data,
    nightRows: pack.nightRows,
    pack: packSheetOf(pack, campaign),
    campaign,
    faces: faceDirectory(pack),
    resolveAsset: () => ({ url: 'x.svg' }),
  };
  return playerViews(pack).flatMap((v) =>
    v.faces.map((i) =>
      letters(
        renderToString(
          <RenderContext.Provider value={value}>
            <Face sheet={v.sheet} faceIndex={i} />
          </RenderContext.Provider>,
        ),
      ),
    ),
  );
}

describe('the prototypes say what the editor produces', () => {
  it.each([
    ['creuxval', 'cx'],
    ['campagne', 'cx'],
    ['campagne', 'sa'],
    ['campagne', 'gn'],
    ['campagne', 'va'],
  ])('%s, pack %s', (file, id) => {
    const pages = prototypePages(file, id);
    expect(pages.length).toBeGreaterThan(15);
    const ours = editorPages(PACKS[id]);
    expect(pages).toHaveLength(ours.length);
    pages.forEach((page, i) => expect(page, `page ${i + 1}`).toBe(ours[i]));
  });
});
