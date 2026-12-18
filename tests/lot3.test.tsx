import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { faceSizeMm, FORMATS, columnWidthMm, pageRule } from '../src/config/formats';
import { checkResolution } from '../src/layout/resolution';
import { FILE_VERSION, parse, serialize } from '../src/model/file';
import { defaultCharacterFlap, getGame, parseGame, publishEchoes, serializeGame, setGame, defaultGame } from '../src/model/game';
import { allSheets, createPack, folio, technicalSheetText } from '../src/model/pack';
import { allowedTypes, checkFace, surfaceOf } from '../src/model/placement';
import { resolveInline, toPlain } from '../src/model/richtext';
import type { Pack, Sheet } from '../src/model/types';
import { packSheetOf, RenderContext } from '../src/render/context';
import { Face } from '../src/render/Face';
import { stepNumbers } from '../src/model/pack';
import { examplePack } from '../src/samples/creuxval/pack';

const pack: Pack = examplePack();
const render = (sheet: Sheet, i: number, p: Pack = pack) =>
  renderToString(
    <RenderContext.Provider
      value={{ numbers: stepNumbers(p), data: p.data, nightRows: p.nightRows, pack: packSheetOf(p), resolveAsset: () => undefined }}
    >
      <Face sheet={sheet} faceIndex={i} />
    </RenderContext.Provider>,
  );
const plain = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '');

describe('chemise', () => {
  it('has four faces with a fixed role and their own surfaces', () => {
    expect(pack.folder.faces.map((_, i) => surfaceOf(pack.folder, i))).toEqual(['folderCover', 'folderDefeat', 'folderReview', 'folderBack']);
    expect(allowedTypes('folderDefeat')).toContain('defeatBox');
    expect(allowedTypes('dayFace')).not.toContain('defeatBox');
    expect(allowedTypes('folderCover')).not.toContain('step');
  });

  it('prints the folios of the prototype', () => {
    expect(pack.folder.faces.map((_, i) => folio(pack.folder, i))).toEqual([
      'Face 1',
      'Face 2 · les feuilles du pack se glissent ici',
      'Face 3',
      'Face 4',
    ]);
  });

  it('computes the technical sheet from the day sheets', () => {
    expect(technicalSheetText(pack)).toBe("7 jours · 5 feuilles · nouvelle règle : l'Obscur");
  });

  it('renders the cover from the pack sheet', () => {
    const cover = render(pack.folder, 0);
    expect(cover).toContain('face--folder face--cover');
    expect(cover).toContain('<p class="pack-number"');
    expect(plain(cover)).toContain('Pack 1');
    expect(plain(cover)).toContain("7 jours · 5 feuilles · nouvelle règle : l'Obscur");
    expect(plain(cover)).toContain('la mine d\'argent de Creuxval s\'est tue');
  });

  it('renders the defeat boxes from the pack data', () => {
    const text = plain(render(pack.folder, 1));
    expect(text).toContain('●Au coin du feu');
    expect(text).toContain('◆Dans le nid');
    expect(text).toContain('Test Agilité ND 8');
  });

  it('renders the review face: steps §18–19, nested list, echo reference, next pack', () => {
    const html = render(pack.folder, 2);
    const text = plain(html);
    expect(text).toContain('18Épilogue');
    expect(text).toContain('19Récompenses');
    expect(text).not.toContain('Faire son sac');
    expect(html).toMatch(/<li><span>Coche tes échos au dos de la chemise, un choix par ligne :<\/span><ul><li>/);
    expect(html).toContain('<span class="echo-ref"><b>Joris : sauvé</b> (Le chant sous Creuxval)</span>');
    expect(text).toContain('Pack 2 · Les marais de sel');
  });

  it('has « Faire son sac » and its sort columns on the verso of day 7, before the end banner', () => {
    const html = render(pack.sheets[5], 1);
    expect(plain(html)).toMatch(/17Faire son sac.*Tu emportes.*Fin du pack/s);
    expect(html).toContain('class="sort-columns"');
  });

  it('renders the back: echo lines, journal and pocket', () => {
    const html = render(pack.folder, 3);
    expect(html.match(/class="echo-line"/g)).toHaveLength(4);
    expect(plain(html)).toContain('Joris');
    expect(plain(html)).toContain('abandonné');
    expect(html).toContain('class="free-text"');
    expect(plain(html)).toContain('Feuille de quêtes · Pack 1');
  });

  it('breaks no placement rule, and a new pack gets a chemise that follows them', () => {
    for (const p of [pack, createPack()]) {
      const issues = allSheets(p).flatMap((s) => s.faces.flatMap((f, i) => checkFace(f, surfaceOf(s, i))));
      expect(issues).toEqual([]);
    }
  });

  it('has a configurable size, provisionally that of a face', () => {
    expect(faceSizeMm(FORMATS.A4, 'folder')).toEqual({ widthMm: 210, heightMm: 297 });
    expect(pageRule(FORMATS.A4)).toContain('@page folder { size: 210mm 297mm');
  });
});

describe('renvoi d’écho', () => {
  it('reads the subject of an own echo, and keeps the title of a published pack', () => {
    const echo = pack.data.echoes[0];
    const ctx = { data: pack.data, numbers: new Map(), packTitle: 'Le chant sous Creuxval' };
    const own = resolveInline({ type: 'echoRef', subject: 'ancien', outcome: 'sauvé', pack: '', ref: echo.id }, ctx);
    expect(own.text).toBe('Joris : sauvé (Le chant sous Creuxval)');
    expect(own.text.slice(0, own.strong)).toBe('Joris : sauvé');
    const other = resolveInline({ type: 'echoRef', subject: 'Bertille', outcome: 'amie', pack: 'Les marais de sel' }, ctx);
    expect(other.text).toBe('Bertille : amie (Les marais de sel)');
  });
});

describe('rabat personnage', () => {
  it('is common: not saved in the pack file, read from the game', () => {
    const saved = JSON.parse(serialize(pack));
    expect(saved.version).toBe(FILE_VERSION);
    expect(saved.pack.characterFlap).toBeUndefined();
    const custom = defaultCharacterFlap();
    custom.faces[0].blocks = custom.faces[0].blocks.slice(0, 3);
    setGame({ ...defaultGame(), characterFlap: custom });
    try {
      expect(parse(serialize(pack)).pack.characterFlap.faces[0].blocks).toHaveLength(3);
    } finally {
      setGame(defaultGame());
    }
  });

  it('follows the prototype', () => {
    const html = render(pack.characterFlap, 0);
    const text = plain(html);
    expect(html).toContain('<h2 class="flap-title">Personnage</h2>');
    expect(text).toContain('Aucun trait choisi : commence par la feuille de création.');
    expect(text).toContain('Fatigue (sur 10)0');
    expect(text).toContain('Charges de la torche3');
    expect(html).toMatch(/class="gauge gauge--accent"[^>]*><i style="width:100%;"/);
    expect(html).toMatch(/class="gauge gauge--ore"[^>]*><i style="width:0%;"/);
    expect(text).toContain('Ouvrir la page de défaite');
    expect(checkFace(pack.characterFlap.faces[0], 'characterFlap')).toEqual([]);
  });

  it('has its own file, with the echoes of published packs', () => {
    const game = publishEchoes(getGame(), pack.title, pack.number, pack.data.echoes);
    const back = parseGame(serializeGame(game));
    expect(back.echoes).toHaveLength(4);
    expect(back.echoes[0]).toMatchObject({ pack: 'Le chant sous Creuxval', subject: 'Joris' });
    expect(() => parseGame('{"kind":"editeur-journal/pack"}')).toThrow();
  });
});

describe('file format 2 → 3', () => {
  it('turns list items into items with sub-items and adds a chemise', () => {
    const v2 = JSON.parse(serialize(pack));
    v2.version = 2;
    delete v2.pack.folder;
    type Raw = { type: string; params: { items: { text: unknown }[] }; children?: Raw[] };
    const lists = (blocks: Raw[]): Raw[] => blocks.flatMap((b) => [...(b.type === 'list' ? [b] : []), ...lists(b.children ?? [])]);
    const rawLists: Raw[] = v2.pack.sheets.flatMap((s: { faces: { blocks: Raw[] }[] }) => s.faces.flatMap((f) => lists(f.blocks)));
    for (const l of rawLists) l.params.items = l.params.items.map((i) => i.text) as never;
    const back = parse(JSON.stringify(v2)).pack;
    const migrated = allSheets(back).flatMap((s) => s.faces.flatMap((f) => lists(f.blocks as unknown as Raw[])))[0] as unknown as Pack['sheets'][0]['faces'][0]['blocks'][0];
    expect(back.folder.faces).toHaveLength(4);
    expect(migrated.type === 'list' && migrated.params.items[0].sub).toEqual([]);
    expect(toPlain(migrated.type === 'list' ? migrated.params.items[0].text : [])).not.toBe('');
  });
});

describe('illustration resolution', () => {
  it('reports an image too small for its printed width', () => {
    const width = columnWidthMm(FORMATS.A4);
    expect(width).toBe(186);
    expect(checkResolution(2197, width).ok).toBe(true);
    const small = checkResolution(800, width);
    expect(small.ok).toBe(false);
    expect(Math.round(small.dpi)).toBe(109);
    expect(small.neededPx).toBe(2197);
    expect(columnWidthMm(FORMATS.A4, 'flap')).toBe(66);
  });
});

describe('paths in parameters', async () => {
  const { getPath, patchAt } = await import('../src/model/paths');
  it('reads and patches nested values without touching the original', () => {
    const params = { items: [{ text: 'a', sub: ['x', 'y'] }, { text: 'b', sub: [] }] };
    expect(getPath(params, 'items.0.sub.1')).toBe('y');
    const patch = patchAt(params, 'items.0.sub.1', 'z');
    expect(patch).toEqual({ items: [{ text: 'a', sub: ['x', 'z'] }, { text: 'b', sub: [] }] });
    expect(Array.isArray((patch.items as unknown[])[0] && (patch.items as { sub: unknown }[])[0].sub)).toBe(true);
    expect(params.items[0].sub[1]).toBe('y');
    expect(patchAt({ title: 'T' }, 'title', 'U')).toEqual({ title: 'U' });
  });
});
