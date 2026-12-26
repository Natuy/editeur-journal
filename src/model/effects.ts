/**
 * What the text of a block says about its effects: its tests and
 * combats (read from the components, not declared), and what its options do.
 * The effects read in the words themselves are in effectText.ts.
 */
import { elementName } from './player';
import { toPlain } from './richtext';
import type { Block, BlockOf, Effect, Inline, PackData, RichText } from './types';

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

/** Ids of the enemies fought only through an option of a Choix, among some blocks. */
export function optionEnemies(blocks: Block[]): Set<string> {
  const out = new Set<string>();
  const visit = (b: Block) => {
    if (b.type === 'choice') for (const o of b.params.options) for (const f of o.fights ?? []) out.add(f.enemy);
    b.children?.forEach(visit);
  };
  blocks.forEach(visit);
  return out;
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

/** Tests and combats of a block, read from its Balises de test and Blocs ennemis. */
export function readChecks(block: Block, data: PackData): string[] {
  const out: string[] = [];
  for (const rt of richTexts(block)) for (const item of rt) if (item.type === 'test') out.push(`Test ${elementName(item.stat, data)} ND ${item.nd}`);
  const visit = (b: Block) => {
    if (b.type === 'enemy') out.push(`Combat : ${b.params.name}`);
    b.children?.forEach(visit);
  };
  visit(block);
  return out;
}
