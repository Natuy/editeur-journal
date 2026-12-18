import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/400-italic.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sc/700.css';
import './styles/components.css';
import './styles/app.css';

import { applyFormat, DEFAULT_FORMAT, FORMATS, type FormatId } from './config/formats';
import { SURFACES, type Surface } from './content/creuxval';
import { describe, watchOverflow } from './layout/overflow';
import { pdfExporter } from './export/pdf';
import { esc } from './components';

let formatId: FormatId = DEFAULT_FORMAT;
const currentFormat = () => FORMATS[formatId];

function renderSurface(surface: Surface): string {
  const spread = surface.faces.length > 1 ? ' spread' : '';
  const faces = surface.faces
    .map(
      (face) => `
      <div class="face-slot">
        <output class="indicator" aria-live="polite"></output>
        <div class="face-frame">
          <article class="face" data-folio="${esc(face.folio)}">
            <div class="face-content"><div class="face-flow">${face.body}</div></div>
            <div class="folio">${esc(face.folio)}</div>
          </article>
        </div>
      </div>`,
    )
    .join('');
  return `<section class="surface" data-surface="${esc(surface.id)}">
    <h2>${esc(surface.label)}</h2>
    <div class="faces${spread}">${faces}</div>
  </section>`;
}

const root = document.getElementById('surfaces')!;
root.innerHTML = SURFACES.map(renderSurface).join('');
applyFormat(currentFormat());

const faces = [...root.querySelectorAll<HTMLElement>('.face')];
const watcher = watchOverflow(faces, currentFormat, (face, result) => {
  const slot = face.closest('.face-slot')!;
  const indicator = slot.querySelector('output')!;
  const text = `${face.dataset.folio} · ${describe(result)}`;
  if (indicator.textContent !== text) indicator.textContent = text;
  indicator.classList.toggle('bad', !result.fits);
  slot.classList.toggle('bad', !result.fits);
  face.dataset.overflowMm = result.overflowMm.toFixed(2);
});

// Format selector: changes the configuration only.
const formatSelect = document.getElementById('format') as HTMLSelectElement;
formatSelect.innerHTML = Object.values(FORMATS)
  .map((f) => `<option value="${f.id}"${f.id === formatId ? ' selected' : ''}>${esc(f.label)}</option>`)
  .join('');
formatSelect.addEventListener('change', () => {
  formatId = formatSelect.value as FormatId;
  applyFormat(currentFormat());
  watcher.refresh();
});

const zoomSelect = document.getElementById('zoom') as HTMLSelectElement;
const applyZoom = () => document.documentElement.style.setProperty('--zoom', zoomSelect.value);
zoomSelect.addEventListener('change', applyZoom);
applyZoom();

const guides = document.getElementById('guides') as HTMLInputElement;
guides.addEventListener('change', () => document.body.classList.toggle('show-guides', guides.checked));

const printButton = document.getElementById('print') as HTMLButtonElement;
printButton.textContent = pdfExporter.label;
printButton.addEventListener('click', () => void pdfExporter.exportPdf(SURFACES, currentFormat()));
