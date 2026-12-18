/**
 * Lot 0 renderers for the components needed by the two test surfaces.
 *
 * Each component is a function of its parameters only: the markup (and thus
 * the look, through components.css) never varies. Text parameters are rich
 * text: trusted HTML strings built with the inline helpers below. Lot 1 will
 * replace these strings with the pack's JSON model.
 */

export type Html = string;

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes plain text for use in HTML. */
export function esc(text: string): Html {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// ---- Inline components ----

/** Balise de test: « Test Force ND 8 ». */
export const testTag = (stat: string, nd: number): Html => `<span class="test-tag">Test ${esc(stat)} ND ${nd}</span>`;

/** Mot-clé: a marker, quest or quest step. */
export const keyword = (name: string): Html => `<span class="keyword">${esc(name)}</span>`;

/** Badge d'environnement: « ◐ Obscur ». */
export const envBadge = (icon: string, name: string): Html => `<span class="env-badge">${esc(icon)} ${esc(name)}</span>`;

/** Badge de défaite: « 0 PV : encart ■ ». */
export const defeatBadge = (symbol: string): Html => `<span class="defeat-badge">0 PV : encart ${esc(symbol)}</span>`;

// ---- Titles and text ----

export interface DayHeaderParams {
  day: number;
  environment?: { icon: string; name: string };
  defeatSymbol: string;
}

/** En-tête de jour. */
export function dayHeader({ day, environment, defeatSymbol }: DayHeaderParams): Html {
  const env = environment ? ` · ${envBadge(environment.icon, environment.name)}` : '';
  return `<p class="day-header">Jour ${day}${env} ${defeatBadge(defeatSymbol)}</p>`;
}

/** Titre de page. */
export const pageTitle = (text: string): Html => `<h2>${esc(text)}</h2>`;

/** Paragraphe. `editable` makes it directly editable on the page (lot 0 overflow test). */
export function paragraph(text: Html, opts: { editable?: boolean } = {}): Html {
  return opts.editable
    ? `<p contenteditable="true" spellcheck="false" class="editable" title="Paragraphe modifiable : tape du texte pour tester le débordement">${text}</p>`
    : `<p>${text}</p>`;
}

/** Liste. */
export const list = (items: Html[]): Html => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

/** Illustration. */
export const illustration = (src: string, alt: string): Html =>
  `<img class="illustration" src="${esc(src)}" alt="${esc(alt)}">`;

/** Consigne de tourne. */
export const turnHint = (text: Html): Html => `<p class="turn-hint">${text}</p>`;

/** Étape: numbered badge and title, then child components. */
export function step(number: number, title: string, children: Html[]): Html {
  return `<div class="step"><b class="step-number">${number}</b><h3 class="step-title">${esc(title)}</h3>\n${children.join('\n')}</div>`;
}

// ---- Game blocks ----

export interface ShopItem {
  name: string;
  detail?: string;
  price: string;
}

/** Boutique. */
export function shop(items: ShopItem[]): Html {
  const rows = items
    .map((i) => `<tr><td>${esc(i.name)}${i.detail ? ` (${esc(i.detail)})` : ''}</td><td>${esc(i.price)}</td></tr>`)
    .join('');
  return `<table class="shop"><tbody>${rows}</tbody></table>`;
}

export interface ResultRow {
  range: string;
  text: Html;
}

/** Table de résultats: lines starting with a bold die range. */
export function resultTable(rows: ResultRow[]): Html {
  return `<ul class="result-table">${rows.map((r) => `<li><b>${esc(r.range)} :</b> ${r.text}</li>`).join('')}</ul>`;
}

/** Piste de cases. */
export function track(boxes: number, opts: { countdown?: boolean; inline?: boolean } = {}): Html {
  const tag = opts.inline ? 'span' : 'div';
  const cls = opts.countdown ? 'track track--countdown' : 'track';
  return `<${tag} class="${cls}">${'<i class="track-box"></i>'.repeat(boxes)}</${tag}>`;
}

// ---- Combat ----

export interface EnemyParams {
  name: string;
  hp: number;
  preparation?: Html[];
  attack: Html;
  sideTracks?: { label: string; boxes: number }[];
  intentDie: string;
  intentTitle: Html;
  intents: { range: string; text: Html }[];
}

/** Bloc ennemi: parts always in the same order. */
export function enemy(e: EnemyParams): Html {
  const parts = [
    `<h3>${esc(e.name)}</h3>`,
    `<div>PV ${track(e.hp)}</div>`,
    ...(e.preparation ?? []).map((p) => `<div>${p}</div>`),
    `<div><b>Ton attaque :</b> ${e.attack}</div>`,
    ...(e.sideTracks ?? []).map((t) => `<div>${esc(t.label)} : ${track(t.boxes, { inline: true })}</div>`),
    `<table><tbody><tr><td>${esc(e.intentDie)}</td><td>${e.intentTitle}</td></tr>${e.intents
      .map((i) => `<tr><td>${esc(i.range)}</td><td>${i.text}</td></tr>`)
      .join('')}</tbody></table>`,
  ];
  return `<div class="enemy">\n${parts.join('\n')}\n</div>`;
}
