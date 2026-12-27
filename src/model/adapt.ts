/**
 * « À adapter »: what a universe still holds of the one it was copied from.
 * Three sorts of leftovers: texts nobody changed since the copy, texts
 * that name an element the sheet no longer has, and elements the character
 * flap does not show. The author may keep any of them as it is.
 */
import { CATALOG } from './catalog';
import type { Game } from './game';
import { defaultPlayer, isShown, shownElements, writtenForms } from './player';
import { toPlain } from './richtext';
import { fieldTexts, type TextValue } from './texts';
import type { Block, Pack, PlayerElement, Sheet, Universe, UniverseOrigin, Words } from './types';
import { CREUXVAL, WORD_GROUPS } from './universe';

type Named = Pick<PlayerElement, 'name' | 'words' | 'test'>;
type Place = 'flap' | 'creation' | 'night' | 'words';

export const PLACE_LABELS: Record<Place, string> = {
  flap: 'Rabat personnage',
  creation: 'Feuille de création',
  night: 'Nuit d’un nouveau pack',
  words: 'Mots imprimés',
};

/** A text of the universe; the parts of one item (a rule and its term) are read together. */
interface CommonText {
  key: string;
  place: Place;
  label: string;
  text: string;
  /** Without the tests: these point to their element, the checks look after them. */
  words: string;
  blockId?: string;
}

/** Something left to adapt. */
export interface Leftover {
  key: string;
  place: Place;
  /** « Encart de règles », or the name of the element for one that is not shown. */
  label: string;
  text: string;
  /** Unchanged since the copy. */
  same: boolean;
  /** How the text names elements the sheet does not have: « torche », « PV ». */
  missing: string[];
  /** An element of the sheet that the flap does not show. */
  element?: string;
  blockId?: string;
  /** What « Garder tel quel » sets aside. */
  keep: string[];
}

/** Path of the list item a text belongs to: « rules.2.term » → « rules.2 ». */
const itemOf = (path: string): string => /^.+?\.\d+/.exec(path)?.[0] ?? '';

function sheetTexts(sheet: Sheet, place: Place, data: { player: PlayerElement[] }): CommonText[] {
  const out: CommonText[] = [];
  const read = (v: TextValue) => (typeof v === 'string' ? v : toPlain(v, { data: data as Pack['data'], numbers: new Map() })).trim();
  const visit = (block: Block) => {
    const def = CATALOG[block.type];
    const parts: { path: string; label: string; value: TextValue }[] = [];
    fieldTexts(block.params as Record<string, unknown>, def.fields, '', '', parts);
    const items = new Map<string, TextValue[]>();
    for (const p of parts) items.set(itemOf(p.path), [...(items.get(itemOf(p.path)) ?? []), p.value]);
    for (const [item, values] of items) {
      const join = (list: TextValue[]) => list.map(read).filter(Boolean).join(' : ');
      const text = join(values);
      if (!text) continue;
      const words = join(values.map((v) => (typeof v === 'string' ? v : v.filter((i) => i.type !== 'test'))));
      out.push({ key: `${block.id}|${item}`, place, label: def.label, text, words, blockId: block.id });
    }
    block.children?.forEach(visit);
  };
  for (const face of sheet.faces) face.blocks.forEach(visit);
  return out;
}

type Common = Pick<Game, 'universe' | 'player' | 'characterFlap' | 'creationSheet'>;

/** The texts the author wrote, or copied, for the whole universe. */
function commonTexts({ universe, player, characterFlap, creationSheet }: Common): CommonText[] {
  const night = universe.nightRows.map((row, i): CommonText => {
    const text = [row.action, row.effect].map((t) => t.trim()).filter(Boolean).join(' : ');
    return { key: `night|${i}`, place: 'night', label: `Ligne ${i + 1}`, text, words: text };
  });
  return [...sheetTexts(characterFlap, 'flap', { player }), ...sheetTexts(creationSheet, 'creation', { player }), ...night.filter((t) => t.text)];
}

const named = (player: PlayerElement[]): Named[] => player.flatMap((e) => [e, ...(e.members ?? [])]).map(({ name, words, test }) => ({ name, words, test }));

/** What a copy remembers of the universe it comes from. */
export function originOf(game: Common): UniverseOrigin {
  return { kind: 'copy', name: game.universe.name, texts: commonTexts(game).map((t) => t.text), elements: named(game.player) };
}

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, "'");

/** How the texts write an element. One that serves the tests goes by its name (« Force »), not by the common word (« force »). */
const formsOf = (e: Named): string[] => (e.test && !e.words.trim() ? [e.name.trim()] : writtenForms(e as PlayerElement)).map(plain).filter(Boolean);

function formPattern(form: string): RegExp {
  const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // « or » is also a small word: only an amount, or an article, makes it gold.
  const before = form.length < 3 && form === form.toLowerCase() ? "(?<=\\d |\\b[dl]')" : '(?<![\\p{L}\\d])';
  return new RegExp(`${before}${escaped}(?![\\p{L}\\d])`, form === form.toLowerCase() ? 'giu' : 'gu');
}

/** Finds, in a text, the elements a sheet does not have: those of Creuxval and of the universe it was copied from. */
function missingFinder(universe: Universe, player: PlayerElement[]): (text: string) => string[] {
  const here = new Set(named(player).flatMap((e) => [...formsOf(e), ...writtenForms(e as PlayerElement), e.name]).map((f) => plain(f).toLowerCase()));
  const others = [...named(defaultPlayer()), ...(universe.origin?.kind === 'copy' ? universe.origin.elements : [])];
  const known = [...new Set(others.flatMap(formsOf))].map((form) => ({ form, ours: here.has(form.toLowerCase()) }));
  // The longest first: « charge de torche » is one thing, not two. Those of the sheet are read too, to be passed over.
  const forms = [...known, ...[...here].filter((f) => !known.some((k) => k.form.toLowerCase() === f)).map((form) => ({ form, ours: true }))]
    .filter((f) => f.form)
    .sort((a, b) => b.form.length - a.form.length)
    .map((f) => ({ ...f, pattern: formPattern(f.form) }));
  return (text) => {
    let rest = plain(text);
    const found: { at: number; form: string }[] = [];
    for (const { form, ours, pattern } of forms)
      rest = rest.replace(pattern, (match, at: number) => {
        if (!ours) found.push({ at, form });
        return '\u0000'.repeat(match.length);
      });
    return [...new Set(found.sort((a, b) => a.at - b.at).map((f) => f.form))];
  };
}

/** What is left to adapt in the universe of a pack, in the order of the sheets; nothing for Creuxval. */
export function leftovers(pack: Pack): Leftover[] {
  const { universe } = pack.data;
  if (universe.id === CREUXVAL) return [];
  const player = pack.data.player.filter((e) => !e.absent);
  const kept = new Set(universe.kept);
  const copied = new Set(universe.origin?.kind === 'copy' ? universe.origin.texts : []);
  const missingIn = missingFinder(universe, player);
  const printed = WORD_GROUPS.flatMap((g) => g.words)
    // The life of an enemy is not that of the player.
    .filter((w) => w.key !== 'enemyLife')
    .map((w): CommonText => ({ key: wordKey(w.key), place: 'words', label: w.label, text: universe.words[w.key], words: universe.words[w.key] }));

  const out: Leftover[] = [];
  for (const t of [...commonTexts({ universe, player, characterFlap: pack.characterFlap, creationSheet: pack.creationSheet }), ...printed]) {
    const same = copied.has(t.text) && !kept.has(`same|${t.text}`);
    const missing = missingIn(t.words).filter((form) => !kept.has(`${form}|${t.key}`));
    if (!same && !missing.length) continue;
    out.push({
      key: t.key,
      place: t.place,
      label: t.label,
      text: t.text,
      same,
      missing,
      blockId: t.blockId,
      keep: [...(same ? [`same|${t.text}`] : []), ...missing.map((form) => `${form}|${t.key}`)],
    });
  }
  const shown = shownElements(pack.characterFlap.faces.flatMap((f) => f.blocks));
  for (const e of player)
    if (!isShown(shown, e) && !kept.has(`hidden|${e.id}`))
      out.push({ key: `hidden|${e.id}`, place: 'flap', label: e.name.trim() || 'Sans nom', text: '', same: false, missing: [], element: e.id, keep: [`hidden|${e.id}`] });
  return out;
}

const wordKey = (key: keyof Words) => `word|${key}`;
