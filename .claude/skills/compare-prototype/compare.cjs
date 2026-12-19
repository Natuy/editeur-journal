#!/usr/bin/env node
/**
 * Compares the faces rendered by the editor with the pages of a prototype.
 *
 * Usage (the dev server must be running: `npm run dev`):
 *   node .claude/skills/comparer-prototype/compare.cjs <pack> [options]
 *
 *   <pack>          creuxval | salicorne | guenoir | varlet
 *   --face <text>   only the editor faces whose text, or prototype label, contains <text>
 *   --out <dir>     output folder (default: <scratchpad or /tmp>/compare-<pack>)
 *   --url <url>     editor URL (default: http://localhost:5173/editeur-journal/)
 *   --scale <n>     deviceScaleFactor of the screenshots (default: 1)
 *
 * For each editor face, the prototype page with the closest text is found
 * (word overlap), then the script writes:
 *   <out>/NN-<label>.png   the editor face (left) and the prototype page (right)
 *   <out>/report.md        pairing, overlap score, words missing or added
 * and prints the report summary. Read the PNGs with the Read tool.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const PACKS = {
  creuxval: { proto: 'creuxval.html', campaign: null },
  salicorne: { proto: 'campagne.html', campaign: 1, tab: 'sa' },
  guenoir: { proto: 'campagne.html', campaign: 2, tab: 'gn' },
  varlet: { proto: 'campagne.html', campaign: 3, tab: 'va' },
};
// In campagne.html, Creuxval is also there (data-pack="cx"), but creuxval.html is the reference.

function args() {
  const a = process.argv.slice(2);
  const opt = { pack: a.find((x) => !x.startsWith('--') && !a[a.indexOf(x) - 1]?.startsWith('--')) };
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[++i];
  return opt;
}

const words = (s) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[’']/g, "'")
    .split(/[^\p{L}\p{N}'§]+/u)
    .filter(Boolean);

function overlap(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.max(1, Math.min(A.size, B.size)) * (Math.min(A.size, B.size) / Math.max(A.size, B.size, 1)) ** 0.25;
}

/** Words of `a` absent from `b` and of `b` absent from `a`, as multisets. */
function wordDiff(a, b) {
  const count = (xs) => xs.reduce((m, w) => m.set(w, (m.get(w) || 0) + 1), new Map());
  const ca = count(a);
  const cb = count(b);
  const only = (x, y) => [...x].flatMap(([w, n]) => Array(Math.max(0, n - (y.get(w) || 0))).fill(w));
  return { editorOnly: only(ca, cb), protoOnly: only(cb, ca) };
}

async function editorFaces(browser, url, pack, scale) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: scale });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForSelector('.pack-render .face', { state: 'attached' });
  if (PACKS[pack].campaign !== null) {
    // Vite serves the source modules: importing them gives the app's own instances.
    const base = new URL(url).pathname.replace(/\/$/, '');
    await page.evaluate(async ({ base, index }) => {
      const files = await import(`${base}/src/editor/fileActions.ts`);
      await files.openExampleCampaign();
      const campaign = await import(`${base}/src/editor/campaign.ts`);
      campaign.showCampaignPack(index);
    }, { base, index: PACKS[pack].campaign });
    await page.waitForTimeout(500);
  }
  // Show the print rendering (every face, at print scale) instead of the app.
  await page.addStyleTag({
    content: '.app{display:none!important} .pack-render{position:static!important;visibility:visible!important;left:0!important} .pack-render .face{margin:0 0 10mm 0}',
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const faces = await page.$$('.pack-render .face');
  const out = [];
  for (const [i, el] of faces.entries()) {
    const info = await el.evaluate((n) => ({
      text: n.innerText,
      classes: n.className,
      folio: n.querySelector('.folio')?.innerText ?? '',
      overflow: (() => {
        const box = n.querySelector('.face-content');
        const flow = n.querySelector('.face-flow');
        return box && flow ? flow.scrollHeight > box.clientHeight + 1 : false;
      })(),
    }));
    out.push({ index: i, ...info, png: await el.screenshot() });
  }
  await page.close();
  return { faces: out, errors };
}

async function protoPages(browser, file, tab, scale) {
  const page = await browser.newPage({ viewport: { width: 760, height: 1000 }, deviceScaleFactor: scale });
  await page.goto('file://' + file);
  await page.addStyleTag({
    // Every view shown; the web-only chrome (dice bar, toast, drawers) out of the way.
    content:
      '.view{display:block!important} #map,.dice,#toast,.scrim,.flap .x{display:none!important} .page{min-height:0!important} .leaves{display:block!important}' +
      ' .flap{position:static!important;transform:none!important;width:auto!important;max-height:none!important;overflow:visible!important;box-shadow:none!important}',
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // Faces of the pack, then the two flaps (shared by every pack of the campaign).
  const sel = (tab ? `section.view[data-pack="${tab}"] article.page` : 'section.view article.page') + ', aside.flap';
  const pages = await page.$$(sel);
  const out = [];
  for (const el of pages) {
    const info = await el.evaluate((n) => {
      if (n.matches('aside')) {
        const c = n.cloneNode(true);
        c.querySelectorAll('button').forEach((b) => b.remove());
        return { text: c.innerText, label: n.getAttribute('aria-label') };
      }
      const s = n.closest('section');
      const siblings = [...s.querySelectorAll('article.page')];
      const label = `${s.dataset.sheet} · ${s.dataset.label}` + (siblings.length > 1 ? ` (${siblings.indexOf(n) + 1}/${siblings.length})` : '');
      return { text: n.innerText, label };
    });
    out.push({ ...info, el });
  }
  return { page, pages: out };
}

async function sideBySide(browser, left, right, title, scale) {
  const page = await browser.newPage({ viewport: { width: 1700, height: 1200 }, deviceScaleFactor: scale });
  const img = (buf) => (buf ? `<img src="data:image/png;base64,${buf.toString('base64')}">` : '<p>(aucune page du prototype)</p>');
  await page.setContent(
    `<style>body{margin:0;font:14px sans-serif;background:#ddd}h1{font-size:14px;margin:6px}
      .row{display:flex;gap:12px;align-items:flex-start;padding:6px}.row>div{flex:1}img{width:100%;border:1px solid #999;background:#fff}</style>
     <h1>${title}</h1><div class="row"><div><b>Éditeur</b>${img(left)}</div><div><b>Prototype</b>${img(right)}</div></div>`,
  );
  const png = await page.screenshot({ fullPage: true });
  await page.close();
  return png;
}

(async () => {
  const opt = args();
  if (!PACKS[opt.pack]) {
    console.error(`Pack inconnu : ${opt.pack}. Choix : ${Object.keys(PACKS).join(', ')}`);
    process.exit(2);
  }
  const root = path.resolve(__dirname, '../../..');
  const url = opt.url || 'http://localhost:5173/editeur-journal/';
  const scale = Number(opt.scale || 1);
  const scratch = process.env.CLAUDE_SCRATCHPAD || process.env.TMPDIR || '/tmp';
  const outDir = path.resolve(opt.out || path.join(scratch, `compare-${opt.pack}`));
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  try {
    const { faces, errors } = await editorFaces(browser, url, opt.pack, scale);
    const proto = await protoPages(browser, path.join(root, 'docs/prototype', PACKS[opt.pack].proto), PACKS[opt.pack].tab, scale);
    const protoWords = proto.pages.map((p) => words(p.text));
    const report = [`# Comparaison ${opt.pack}`, '', `${faces.length} faces dans l'éditeur, ${proto.pages.length} pages dans le prototype.`, ''];
    if (errors.length) report.push('## Erreurs console', '', ...errors.map((e) => `- ${e}`), '');
    report.push('| # | Face de l\'éditeur | Page du prototype | Recouvrement | Débordement |', '| --- | --- | --- | --- | --- |');
    const details = [];
    const used = new Set();
    for (const f of faces) {
      const fw = words(f.text);
      let best = -1;
      let score = 0;
      protoWords.forEach((pw, j) => {
        const s = overlap(fw, pw);
        if (s > score) [best, score] = [j, s];
      });
      const match = best >= 0 && score >= 0.3 ? proto.pages[best] : null;
      const first = f.text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 2).join(' · ').slice(0, 70);
      const label = `${first}${f.folio ? ` [${f.folio}]` : ''}`;
      if (opt.face && !(label + ' ' + (match?.label ?? '')).toLowerCase().includes(opt.face.toLowerCase())) continue;
      if (match) used.add(best);
      const pct = Math.round(score * 100);
      report.push(`| ${f.index} | ${label.replace(/\|/g, '/')} | ${match ? match.label : '—'} | ${pct} % | ${f.overflow ? '**oui**' : 'non'} |`);
      const protoPng = match ? await match.el.screenshot() : null;
      const name = `${String(f.index).padStart(2, '0')}-${first.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.png`;
      fs.writeFileSync(path.join(outDir, name), await sideBySide(browser, f.png, protoPng, `${label} ↔ ${match?.label ?? '—'} (${pct} %)`, scale));
      if (match) {
        const d = wordDiff(fw, protoWords[best]);
        const list = (ws) => (ws.length > 40 ? `${ws.length} mots (contenu différent : voir l'image)` : ws.join(' ') || '—');
        if (d.editorOnly.length || d.protoOnly.length)
          details.push(
            `### ${f.index} · ${label}`,
            '',
            `- Seulement dans l'éditeur : ${list(d.editorOnly)}`,
            `- Seulement dans le prototype : ${list(d.protoOnly)}`,
            '',
          );
      }
    }
    if (!opt.face) {
      const unused = proto.pages.filter((_, j) => !used.has(j));
      if (unused.length) report.push('', '## Pages du prototype sans face correspondante', '', ...unused.map((p) => `- ${p.label}`));
    }
    if (details.length) report.push('', '## Écarts de texte (mots, sans ordre)', '', ...details);
    fs.writeFileSync(path.join(outDir, 'report.md'), report.join('\n') + '\n');
    console.log(report.join('\n'));
    console.log(`\nImages et rapport : ${outDir}`);
    await proto.page.close();
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
