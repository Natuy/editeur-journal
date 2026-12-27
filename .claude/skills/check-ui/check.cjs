#!/usr/bin/env node
/**
 * Walks through the editor on several screen sizes and reports what does not fit.
 *
 * Usage (after `npm run build`, with `npx vite preview --port 4173 --strictPort` running):
 *   node .claude/skills/check-ui/check.cjs [options]
 *
 *   --only <names>  comma-separated formats (default: all, see FORMATS)
 *   --out <dir>     output folder (default: <scratchpad or /tmp>/check-ui)
 *   --url <url>     editor URL (default: http://localhost:4173/editeur-journal/)
 *   --scale <n>     deviceScaleFactor of the screenshots (default: 1)
 *
 * On the dev server the web exports are skipped, and the report says so: their
 * player only exists once built.
 *
 * Writes <out>/<format>/NN-<screen>.png, one <out>/<format>.png with every
 * screen of the format side by side, and <out>/report.md, also printed.
 * Exit code 1 when there is at least one error.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const FORMATS = {
  phone: { width: 390, height: 664, touch: true },
  'phone-small': { width: 340, height: 600, touch: true },
  'phone-landscape': { width: 844, height: 390, touch: true },
  tablet: { width: 768, height: 1024, touch: true },
  laptop: { width: 1366, height: 768 },
  desktop: { width: 1920, height: 1080 },
};
/** Smaller than this, px, a control is hard to touch. */
const TOUCH_MIN = 32;
/** A face narrower than this on screen, px, cannot be used. */
const FACE_MIN = 200;

const opt = {};
for (let i = 2; i < process.argv.length; i += 2) opt[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const url = opt.url ?? 'http://localhost:4173/editeur-journal/';
const out = path.resolve(opt.out ?? path.join(process.env.CLAUDE_SCRATCHPAD ?? '/tmp', 'check-ui'));
const names = opt.only ? opt.only.split(',') : Object.keys(FORMATS);
const unknown = names.filter((n) => !FORMATS[n]);
if (unknown.length) {
  console.error(`Format inconnu : ${unknown.join(', ')}. Formats : ${Object.keys(FORMATS).join(', ')}`);
  process.exit(2);
}

/** Runs in the page: what is cut, too wide or too small on the screen shown. */
function inspect({ touch, faces, TOUCH_MIN, FACE_MIN }) {
  const errors = [];
  const warnings = [];
  const dialog = document.querySelector('dialog[open]');
  const root = dialog ?? document.body;
  const name = (el) => {
    const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
    const text = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${el.tagName.toLowerCase()}${cls}${text ? ` « ${text} »` : ''}`;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility === 'visible' && !el.closest('[inert], .pack-render');
  };
  const page = document.documentElement;
  if (page.scrollWidth > innerWidth + 1) errors.push(`la page déborde : ${page.scrollWidth} px pour ${innerWidth}`);
  // The panes scroll down, never sideways (« Ajuster » is the zoom in use).
  const PANES = '.left, .center, .right-scroll, .palette, .add-sheet-body, .add-sheet-list, .add-sheet-detail, .menu-list';
  for (const pane of root.querySelectorAll(PANES)) {
    if (shown(pane) && pane.scrollWidth > pane.clientWidth + 1) errors.push(`${name(pane).split(' «')[0]} défile de côté : ${pane.scrollWidth} px pour ${pane.clientWidth}`);
  }
  // A control cut by the screen, or by a box that hides what goes past it. A box made to scroll sideways (graph, table) is fine.
  const controls = [...root.querySelectorAll('button, select, input, textarea, summary, a[href]')].filter((el) => shown(el) && !el.closest('.face, .faces') && !el.matches('.add-sheet-card > input'));
  const cut = [];
  const small = [];
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    let left = 0;
    let right = innerWidth;
    let scrolls = false;
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'visible') continue;
      if (o !== 'hidden' && !p.matches(PANES) && p !== document.body && p !== page) scrolls = true;
      const b = p.getBoundingClientRect();
      left = Math.max(left, b.left);
      right = Math.min(right, b.right);
    }
    if (!scrolls && (r.left < left - 2 || r.right > right + 2)) cut.push(name(el));
    if (touch && !el.matches('.link, a, [type="checkbox"], [type="radio"]') && Math.min(r.height, r.width) < TOUCH_MIN) small.push(name(el));
  }
  const list = (xs) => `${[...new Set(xs)].slice(0, 4).join(', ')}${new Set(xs).size > 4 ? `… (${xs.length} en tout)` : ''}`;
  if (cut.length) errors.push(`coupé au bord : ${list(cut)}`);
  if (small.length) warnings.push(`moins de ${TOUCH_MIN} px, difficile à toucher : ${list(small)}`);
  if (faces) {
    const box = document.querySelector('.center').getBoundingClientRect();
    const widths = [...document.querySelectorAll('.center .faces .face')].map((f) => {
      const r = f.getBoundingClientRect();
      return Math.round(Math.min(r.right, box.right, innerWidth) - Math.max(r.left, box.left, 0));
    });
    if (!widths.length) errors.push('aucune face affichée');
    else if (Math.min(...widths) < FACE_MIN) errors.push(`face visible sur ${Math.max(0, Math.min(...widths))} px de large`);
  }
  return { errors, warnings };
}

/** Set when the server is the dev one: the player of the web exports is not built. */
let dev = false;

async function walk(browser, formatName) {
  const format = FORMATS[formatName];
  const dir = path.join(out, formatName);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: format.width, height: format.height },
    deviceScaleFactor: Number(opt.scale ?? 1),
    hasTouch: !!format.touch,
    isMobile: !!format.touch,
    acceptDownloads: true,
  });
  context.setDefaultTimeout(5000);
  const results = [];
  const shots = [];
  let current = 'ouverture';
  const report = (level, message) => results.push({ format: formatName, screen: current, level, message });
  const listen = (p) => {
    p.on('pageerror', (e) => report('error', `erreur JavaScript : ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && report('error', `console : ${m.text()}`));
    p.on('dialog', (d) => void d.accept(d.type() === 'prompt' ? 'Copie' : undefined));
  };
  const page = await context.newPage();
  listen(page);

  const screen = async (name, { faces = false, on = page } = {}) => {
    current = name;
    await on.waitForTimeout(300); // Measures and zoom settle.
    const file = path.join(dir, `${String(shots.length + 1).padStart(2, '0')}-${name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w]+/g, '-').toLowerCase()}.png`);
    await on.screenshot({ path: file });
    shots.push({ name, file });
    const found = await on.evaluate(inspect, { touch: !!format.touch, faces, TOUCH_MIN, FACE_MIN });
    found.errors.forEach((m) => report('error', m));
    found.warnings.forEach((m) => report('warning', m));
  };
  /** One step of the walk: a control that cannot be reached is an error, and the walk goes on. */
  const step = async (name, run) => {
    current = name;
    try {
      await run();
    } catch (e) {
      report('error', `étape impossible : ${e.message.split('\n')[0]}`);
      await page.keyboard.press('Escape').catch(() => {});
    }
  };
  // The compact layout shows one pane at a time; the three columns need no tab.
  const compact = async () => (await page.locator('.pane-tabs').count()) > 0;
  const pane = async (label) => {
    if (await compact()) await page.locator('.pane-tabs button').nth({ Pack: 0, Faces: 1, Paramètres: 2 }[label]).click();
  };
  const menu = async (label, item) => {
    await page.locator('.toolbar .menu > button', { hasText: label }).click();
    if (item) await page.locator('.menu-list button', { hasText: item }).first().click();
  };
  const tool = async (label) => {
    await pane('Pack');
    if (!(await page.locator('.tree-tools').evaluate((d) => d.open))) await page.locator('.tree-tools summary').click();
    await page.locator('.tree-page', { hasText: label }).click();
  };
  const play = async (name) => {
    await page.locator('.toolbar button', { hasText: 'Mode test' }).click();
    await screen(name);
    await page.locator('.player-bar button', { hasText: 'Quitter' }).click();
  };
  const exported = async (name, item) => {
    const download = page.waitForEvent('download');
    download.catch(() => {});
    await menu('Exporter', item);
    const file = path.join(dir, `${name}.html`);
    await (await download).saveAs(file);
    const web = await context.newPage();
    listen(web);
    await web.goto(`file://${file}`);
    await web.waitForSelector('.player');
    await screen(name, { on: web });
    await web.close();
    fs.rmSync(file);
  };

  try {
    await page.goto(url, { timeout: 20000 });
    await page.waitForSelector('.app', { timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    if (await page.locator('script[src*="@vite/client"]').count()) dev = true;

    await step('face', () => screen('face', { faces: true }));
    await step('arborescence', async () => {
      await pane('Pack');
      await screen('arborescence');
    });
    await step('double page', async () => {
      await pane('Pack');
      await page.locator('.tree-view', { hasText: 'Faces 2–3' }).first().click();
      await screen('double page', { faces: true });
    });
    await step('composant sélectionné', async () => {
      await page.locator('.canvas .face [data-block-id] [data-block-id]').first().click();
      await screen('composant sélectionné', { faces: true });
    });
    await step('paramètres', async () => {
      await pane('Paramètres');
      await screen('paramètres');
    });
    await step('palette', async () => {
      await pane('Faces');
      await page.locator('.palette-bar .palette-toggle').click();
      await screen('palette');
      await page.locator('.palette-head .palette-toggle').click();
    });
    await step('menu Fichier', async () => {
      await menu('Fichier');
      await screen('menu Fichier');
      await page.keyboard.press('Escape');
    });
    await step('menu Exporter', async () => {
      await menu('Exporter');
      await screen('menu Exporter');
      await page.keyboard.press('Escape');
    });
    await step('données du pack', async () => {
      await pane('Pack');
      await page.locator('.tree-data').first().click();
      await screen('données du pack');
    });
    await step('éléments du joueur', async () => {
      await pane('Pack');
      await page.locator('.tree-common .tree-data', { hasText: 'Éléments du joueur' }).click();
      await page.locator('.player-element summary', { hasText: 'Fatigue' }).click();
      await screen('éléments du joueur');
    });
    await step('groupe et emplacement', async () => {
      const add = (label) => page.locator('.panel-actions').last().locator('button', { hasText: label }).click();
      await add('Groupe');
      await page.locator('.player-element .player-element summary').first().click();
      await screen('groupe');
      await add('Emplacement');
      await screen('emplacement');
      // The sheet is the game's: leave it as it was.
      for (let i = 0; i < 2; i++) await page.locator('.toolbar button[title^="Annuler"]').click();
    });
    await step('univers', async () => {
      await pane('Pack');
      await page.locator('.tree-common .tree-data', { hasText: 'Univers' }).click();
      await screen('univers');
      await page.locator('.panel summary', { hasText: 'Mots imprimés' }).click();
      await page.locator('.panel summary', { hasText: 'Nuit' }).click();
      await screen('univers, mots et nuit');
      // A copy has texts to adapt; the undo brings the universe of the example back.
      await page.locator('.panel button', { hasText: 'Copier en un nouvel univers' }).click();
      await page.locator('.leftovers summary').click();
      await page.locator('.leftovers summary').scrollIntoViewIfNeeded();
      await screen('univers, à adapter');
      await page.locator('.toolbar button[title^="Annuler"]').click();
    });
    await step('apparence', async () => {
      await pane('Pack');
      await page.locator('.tree-common .tree-data', { hasText: 'Univers' }).click();
      const panel = page.locator('.panel');
      await panel.getByLabel('Police').selectOption('typewriter');
      await panel.getByLabel('Cadres').selectOption('cut');
      await panel.getByLabel('Cases à cocher').selectOption('round');
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 90"><path d="M10 80 L150 10 L290 80 Z" fill="#ff9a7f"/></svg>';
      await panel.getByLabel('Image du logo').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await panel.locator('.logo-field img').waitFor();
      await panel.locator('.logo-field').scrollIntoViewIfNeeded();
      await screen('univers, apparence');
      await panel.locator('button', { hasText: 'Retirer le logo' }).click();
      await panel.getByLabel('Police').selectOption('alegreya');
      await panel.getByLabel('Cadres').selectOption('');
      await panel.getByLabel('Cases à cocher').selectOption('');
    });
    await step('mes univers', async () => {
      await pane('Pack');
      await page.locator('.tree-common .tree-data', { hasText: 'Univers' }).click();
      await page.locator('.panel button', { hasText: 'Mes univers' }).click();
      await screen('mes univers');
      // Another version of the copy made above arrives: the editor asks which one to keep.
      const card = page.locator('.universe-card', { has: page.locator('h3', { hasText: 'Copie' }) }).first();
      const [file] = await Promise.all([page.waitForEvent('download'), card.locator('button', { hasText: 'Exporter' }).click()]);
      const other = fs.readFileSync(await file.path(), 'utf8').replace('"day": "Jour"', '"day": "Cycle"');
      await page.locator('.universes input[type="file"]').setInputFiles({ name: 'jeu.json', mimeType: 'application/json', buffer: Buffer.from(other) });
      await page.locator('.dialog-choices').waitFor();
      await screen('mes univers, deux versions');
      await page.locator('.dialog-buttons button').click();
    });
    await step('fiche du pack', async () => {
      await pane('Pack');
      await page.locator('.tree-pack').click();
      await screen('fiche du pack');
    });
    await step('ajouter une feuille', async () => {
      await pane('Pack');
      await page.locator('.tree-add button').click();
      await screen('ajouter une feuille');
      await page.locator('.add-sheet-buttons button', { hasText: 'Annuler' }).click();
    });
    for (const t of ['Contrôles', 'Carte des étapes', 'Graphe des repères', 'Équilibrage', 'Texte du pack']) {
      await step(t, async () => {
        await tool(t);
        await screen(t);
      });
    }
    await step('mode test', () => play('mode test'));
    if (!dev) await step('version web', () => exported('version web', /web/i));

    // The campaign: longer names, more buttons, packs of the three types.
    await step('campagne', async () => {
      await menu('Fichier', 'Campagne La route du sel');
      await page.waitForSelector('.tree-campaign-packs', { state: 'attached' });
      await pane('Pack');
      await screen('campagne');
    });
    await step('campagne · hub', async () => {
      await pane('Pack');
      await page.locator('.tree-campaign-pack').nth(1).click();
      await screen('campagne · hub', { faces: true });
    });
    await step('campagne · mode test', () => play('campagne · mode test'));
    if (!dev) await step('campagne · version web', () => exported('campagne · version web', /campagne.*web|web.*campagne/i));
  } catch (e) {
    if (e.message.includes('ERR_CONNECTION_REFUSED')) throw e;
    report('error', `parcours arrêté : ${e.message.split('\n')[0]}`);
  }
  await context.close();
  await sheet(browser, formatName, shots);
  return { results, count: shots.length };
}

/** Every screenshot of a format on one image, to be read at a glance. */
async function sheet(browser, name, shots) {
  const { width, height } = FORMATS[name];
  const w = Math.min(width, 480);
  const perRow = Math.max(3, Math.floor(1900 / (w + 12)));
  const page = await browser.newPage({ viewport: { width: perRow * (w + 12) + 12, height: 800 } });
  const img = (s) => `<figure><figcaption>${s.name}</figcaption><img width="${w}" height="${Math.round((w * height) / width)}" src="data:image/png;base64,${fs.readFileSync(s.file, 'base64')}"></figure>`;
  await page.setContent(
    `<style>body{margin:12px;display:flex;flex-wrap:wrap;gap:12px;background:#b8447a;font:bold 16px sans-serif;color:#fff}figure{margin:0}img{display:block}</style>${shots.map(img).join('')}`,
  );
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
  await page.close();
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const all = [];
  let screens = 0;
  // A few formats at a time: enough to be quick, without starving each other.
  const queue = [...names];
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (let n = queue.shift(); n; n = queue.shift()) {
        const { results, count } = await walk(browser, n);
        all.push(...results);
        screens += count;
      }
    }),
  );
  await browser.close();
  // The same message on several screens of a format: one line.
  const lines = (level) => {
    const by = new Map();
    for (const r of all.filter((x) => x.level === level)) {
      const key = `${r.format}|${r.message}`;
      if (!by.has(key)) by.set(key, { ...r, screens: new Set() });
      by.get(key).screens.add(r.screen);
    }
    return [...by.values()].sort((a, b) => names.indexOf(a.format) - names.indexOf(b.format)).map((r) => `- **${r.format}** · ${[...r.screens].join(', ')} : ${r.message}`);
  };
  const errors = lines('error');
  const warnings = lines('warning');
  const report = [
    '# Interface de l’éditeur',
    '',
    `${names.length} formats (${names.join(', ')}), ${screens} écrans : ${errors.length} erreur(s), ${warnings.length} avertissement(s).`,
    ...(dev ? ['', '**Versions web non vérifiées** : serveur de développement. Relance sur `npx vite preview` après `npm run build`.'] : []),
    ...(errors.length ? ['', '## Erreurs', '', ...errors] : []),
    ...(warnings.length ? ['', '## Avertissements', '', ...warnings] : []),
    '',
    `Captures : ${names.map((n) => path.join(out, `${n}.png`)).join(' · ')}`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(out, 'report.md'), report);
  console.log(report);
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e.message.includes('ERR_CONNECTION_REFUSED') ? `Aucun serveur sur ${url} : lance « npm run build && npx vite preview --port 4173 --strictPort ».` : e);
  process.exit(2);
});
