import { describe, expect, it } from 'vitest';
import { refNumbers } from '../src/model/refs';
import { keyword, rich, stepRef } from '../src/model/richtext';
import { collectTexts, findMatches, fixTextTypography, fromSegments, getText, replaceMatches, segmentsOf, setText, typographyChanges, type SearchOptions } from '../src/model/texts';
import { fixTypography, NBSP, typeInPlainText, typingCorrection } from '../src/model/typography';
import { examplePack } from '../src/samples/creuxval/pack';

const opts = (query: string, more: Partial<SearchOptions> = {}): SearchOptions => ({ query, matchCase: false, matchAccents: false, wholeWord: false, ...more });

describe('French typography', () => {
  it('puts a no-break space before « ; : ! ? » and inside guillemets', () => {
    expect(fixTypography('Choisis : la mine ou le village ?')).toBe(`Choisis${NBSP}: la mine ou le village${NBSP}?`);
    expect(fixTypography('Vraiment!')).toBe(`Vraiment${NBSP}!`);
    expect(fixTypography('« Rien »')).toBe(`«${NBSP}Rien${NBSP}»`);
    expect(fixTypography('«Rien»')).toBe(`«${NBSP}Rien${NBSP}»`);
  });

  it('turns straight quotes into guillemets and three dots into an ellipsis', () => {
    expect(fixTypography('Il dit "non" et part...')).toBe(`Il dit «${NBSP}non${NBSP}» et part…`);
  });

  it('leaves apostrophes, colons without a space, numbers and already correct text alone', () => {
    expect(fixTypography("L'entrée 1:2")).toBe("L'entrée 1:2");
    const ok = `Si tu as${NBSP}: rien${NBSP}?!`;
    expect(fixTypography(ok)).toBe(ok);
    expect(fixTypography('{§:abc123}')).toBe('{§:abc123}');
  });

  it('corrects a run cut by an inline component as if whole', () => {
    // « Coche [Ami] ! » : the run after the keyword starts with « ! ».
    expect(fixTypography('!', 'x')).toBe(`${NBSP}!`);
    expect(fixTypography('Et alors ', '', ':')).toBe(`Et alors${NBSP}`);
    const rt = rich('Coche ', keyword('Ami'), ' ; puis va au ', stepRef('s1'), '!');
    expect(fixTextTypography(rt)).toEqual(rich('Coche ', keyword('Ami'), `${NBSP}; puis va au `, stepRef('s1'), `${NBSP}!`));
  });

  it('corrects while typing, on the text before the caret', () => {
    expect(typingCorrection('Choisis :')).toEqual({ length: 2, insert: `${NBSP}:` });
    expect(typingCorrection('Il dit "')).toEqual({ length: 1, insert: `«${NBSP}` });
    expect(typingCorrection(`Il dit «${NBSP}non"`)).toEqual({ length: 1, insert: `${NBSP}»` });
    expect(typingCorrection('Et...')).toEqual({ length: 3, insert: '…' });
    expect(typingCorrection('Bonjour')).toBeUndefined();
    expect(typeInPlainText('Choisis : la suite', 9)).toEqual({ value: `Choisis${NBSP}: la suite`, caret: 9 });
  });
});

describe('texts of the pack', () => {
  const pack = examplePack();
  const texts = collectTexts(pack);
  const ctx = { data: pack.data, numbers: refNumbers(pack), packTitle: pack.title };

  it('lists the texts of every face, the pack sheet and the pack data', () => {
    expect(texts.length).toBeGreaterThan(300);
    expect(texts[0]).toMatchObject({ group: 'Fiche du pack', label: 'Titre', value: pack.title });
    const groups = new Set(texts.map((t) => t.group));
    expect([...groups].some((g) => g.startsWith('Chemise'))).toBe(true);
    expect([...groups].some((g) => g.startsWith('Données du pack'))).toBe(true);
    expect(texts.some((t) => t.label.startsWith('Étape §1'))).toBe(true);
    expect(texts.filter((t) => t.common).every((t) => /^(Rabat personnage|Création)/.test(t.group))).toBe(true);
  });

  it('reads and writes each text where it lives', () => {
    for (const t of texts.slice(0, 80)) expect(getText(pack, t)).toEqual(t.value);
    const step = texts.find((t) => t.label.startsWith('Étape §1'))!;
    const next = setText(pack, step, 'Le seuil');
    expect(getText(next, step)).toBe('Le seuil');
    expect(getText(pack, step)).not.toBe('Le seuil');
  });

  it('finds words without regard to case and accents, whole words on demand', () => {
    const seg = segmentsOf('Étape à l’Entrée, entrées', ctx);
    expect(findMatches(seg, opts('entree')).length).toBe(2);
    expect(findMatches(seg, opts('entree', { wholeWord: true })).length).toBe(1);
    expect(findMatches(seg, opts('entree', { matchAccents: true })).length).toBe(0);
    expect(findMatches(seg, opts('Entrée', { matchCase: true, matchAccents: true })).length).toBe(1);
    expect(findMatches(seg, opts("l'entrée")).length).toBe(1);
  });

  it('replaces in typed text only, never inside a component or a renvoi', () => {
    const rt = rich('Va voir Joris, ', keyword('Joris'), ' attend.');
    const seg = segmentsOf(rt, ctx);
    const ms = findMatches(seg, opts('joris'));
    expect(ms.map((m) => m.editable)).toEqual([true, false]);
    expect(fromSegments(replaceMatches(seg, ms, 'Aubin'), rt)).toEqual(rich('Va voir Aubin, ', keyword('Joris'), ' attend.'));

    const plain = 'Va au {§:abc} puis au jour';
    const pseg = segmentsOf(plain, ctx);
    expect(findMatches(pseg, opts('abc'))).toEqual([]);
    expect(fromSegments(replaceMatches(pseg, findMatches(pseg, opts('jour')), 'soir'), plain)).toBe('Va au {§:abc} puis au soir');
  });

  it('proposes the typography pass on Creuxval, which never changes the step numbers or renvois', () => {
    const changes = typographyChanges(pack);
    expect(changes.length).toBeGreaterThan(50);
    let next = pack;
    for (const c of changes) next = setText(next, c.entry, c.value);
    expect(typographyChanges(next)).toEqual([]);
    expect(refNumbers(next)).toEqual(refNumbers(pack));
    const plainAfter = (p: typeof pack) => collectTexts(p).map((t) => segmentsOf(t.value, ctx).map((s) => s.text).join('').replace(/\u00a0/g, ' '));
    // Only spaces became no-break spaces (and quotes or dots, absent from Creuxval).
    expect(plainAfter(next).map((s) => s.replace(/ (?=[;:!?»])|(?<=«) /g, ''))).toEqual(plainAfter(pack).map((s) => s.replace(/ (?=[;:!?»])|(?<=«) /g, '')));
  });
});
