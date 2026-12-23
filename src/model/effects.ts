/**
 * What the text of a block says about its effects: keywords used, tests
 * and combats (read from the components, not declared), and the effects
 * the editor proposes for keywords that have none.
 */
import { toPlain } from './richtext';
import type { Block, BlockOf, ChoiceOption, DataRef, Effect, EffectVerb, Inline, RichText } from './types';

const INLINE_TYPES = new Set(['text', 'keyword', 'test', 'env', 'defeat', 'symbol', 'stepRef', 'dayRef', 'echoRef']);

function isRichText(value: unknown): value is RichText {
  return Array.isArray(value) && value.length > 0 && value.every((v) => v && typeof v === 'object' && INLINE_TYPES.has((v as Inline).type));
}

/** Every rich text of a block and its children. */
export function richTexts(block: Block): RichText[] {
  const out: RichText[] = [];
  const walk = (value: unknown) => {
    if (isRichText(value)) out.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(block.params);
  block.children?.forEach((c) => out.push(...richTexts(c)));
  return out;
}

/**
 * What each option of a Choix does, one list per option the player may pick
 * (the « ne rien faire » option does nothing). Undefined when the block is
 * not a Choix, or when no option declares an effect.
 */
export function choiceOutcomes(block: Block): Effect[][] | undefined {
  if (block.type !== 'choice' || !block.params.options.some((o) => o.effects?.length)) return undefined;
  const outcomes = block.params.options.map((o) => o.effects ?? []);
  return toPlain(block.params.passOption).trim() ? [...outcomes, []] : outcomes;
}

/** Every declared effect of a block, those of the options of a Choix included, whichever is picked. */
export function declaredEffects(block: Block): Effect[] {
  return [...(block.effects ?? []), ...(choiceOutcomes(block) ?? []).flat()];
}

/** Name of an option, for lists: « Le wagonnet », or the start of its text. */
export function optionName(block: BlockOf<'choice'>, index: number): string {
  const o = block.params.options[index];
  const name = o.label.trim() || toPlain(o.text).trim();
  return name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name || `Option ${index + 1}`;
}

export interface KeywordUse {
  ref: DataRef;
  label: string;
  /** Verb guessed from the words just before the keyword. */
  verb: EffectVerb;
}

/** « Coche Nid alerté » gives, « décoche » consumes, anything else (« Si tu as… ») requires. */
export function guessVerb(before: string): EffectVerb {
  const tail = before.toLowerCase().slice(-40);
  if (/décoche\s*(l'étape\s*)?$/.test(tail)) return 'consumes';
  if (/coche\s*(l'étape\s*)?$/.test(tail)) return 'gives';
  return 'requires';
}

export function keywordUses(texts: RichText[]): KeywordUse[] {
  const uses: KeywordUse[] = [];
  for (const rt of texts) {
    rt.forEach((item, i) => {
      if (item.type !== 'keyword' || !item.ref) return;
      const prev = rt[i - 1];
      uses.push({ ref: item.ref, label: item.label, verb: guessVerb(prev?.type === 'text' ? prev.text : '') });
    });
  }
  return uses;
}

/** Tests and combats of a block, read from its Balises de test and Blocs ennemis. */
export function readChecks(block: Block): string[] {
  const out: string[] = [];
  for (const rt of richTexts(block)) for (const item of rt) if (item.type === 'test') out.push(`Test ${item.stat} ND ${item.nd}`);
  const visit = (b: Block) => {
    if (b.type === 'enemy') out.push(`Combat : ${b.params.name}`);
    b.children?.forEach(visit);
  };
  visit(block);
  return out;
}

/** Rich texts of a block and its children, without the options of a Choix: they declare their own effects. */
function textsOutsideOptions(block: Block): RichText[] {
  const own = block.type === 'choice' ? richTexts({ ...block, params: { ...block.params, options: [] } }) : richTexts({ ...block, children: undefined } as Block);
  return [...own, ...(block.children ?? []).flatMap(textsOutsideOptions)];
}

function propose(texts: RichText[], declared: Effect[]): Effect[] {
  const has = (ref: DataRef) => declared.some((e) => e.target.id === ref.id && e.target.kind === ref.kind);
  const seen = new Set<string>();
  const out: Effect[] = [];
  for (const use of keywordUses(texts)) {
    if (use.ref.kind === 'quest' || has(use.ref) || seen.has(use.ref.id)) continue;
    seen.add(use.ref.id);
    const target: Effect['target'] = use.ref.pack ? { kind: use.ref.kind, id: use.ref.id, pack: use.ref.pack } : { kind: use.ref.kind, id: use.ref.id };
    out.push({ verb: use.verb, target, quantity: '', certainty: 'possible' });
  }
  return out;
}

/** Keywords linked to a landmark or quest step with no effect on it yet. */
export function proposedEffects(block: Block): Effect[] {
  return propose(textsOutsideOptions(block), block.effects ?? []);
}

/** The same for one option of a Choix; `step`: the effects of its step, where the option's may still be declared. */
export function proposedOptionEffects(option: ChoiceOption, step: Effect[]): Effect[] {
  return propose([option.text], [...(option.effects ?? []), ...step]);
}
