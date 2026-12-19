/**
 * Bloc ennemi (lot 9): a card written in the block, or a renvoi to an enemy
 * of the pack data, whose card is then read there (a change of the enemy
 * shows in every block that names it). The block keeps what is its own:
 * the group, the side tracks, the declared fight.
 */
import type { BlockParams, EnemyData, PackData, ResultRow, RichText } from './types';

export interface EnemyCard {
  name: string;
  hp: number;
  preparation: RichText[];
  attack: RichText;
  intentDie: string;
  intentNote: string;
  intents: ResultRow[];
  /** The block names a declared enemy. */
  declared?: EnemyData;
  /** The block names an enemy the pack data no longer declares. */
  missing: boolean;
}

export function enemyCard(params: BlockParams['enemy'], data: PackData): EnemyCard {
  const declared = params.enemy ? data.enemies.find((e) => e.id === params.enemy) : undefined;
  if (!declared) {
    const { name, hp, preparation, attack, intentDie, intentNote, intents } = params;
    return { name, hp, preparation, attack, intentDie, intentNote, intents, missing: !!params.enemy };
  }
  return {
    name: params.name.trim() || declared.name,
    hp: declared.hp,
    preparation: declared.preparation,
    attack: declared.attack,
    intentDie: declared.intentDie,
    intentNote: declared.intentNote,
    intents: declared.intents,
    declared,
    missing: false,
  };
}

/** Number of enemies of a block, and the most it can be (« 2, ou 3 avec Camp alerté »). */
export function enemyCount(params: BlockParams['enemy']): { count: number; max: number } {
  const count = Math.max(1, params.count ?? 1);
  return { count, max: Math.max(count, params.countMax ?? 0) };
}

/** A declared enemy taken from the card of a block (« Déclarer dans les données »). */
export function declareEnemy(params: BlockParams['enemy'], id: string): EnemyData {
  const { name, hp, preparation, attack, intentDie, intentNote, intents } = params;
  return structuredClone({ id, name, hp, preparation, attack, intentDie, intentNote, intents });
}

/** A declared enemy with the same name as the card of a block not linked yet: the editor offers to link it. */
export function sameNameEnemy(params: BlockParams['enemy'], data: PackData): EnemyData | undefined {
  if (params.enemy) return undefined;
  const name = params.name.trim().toLowerCase();
  return name ? data.enemies.find((e) => e.name.trim().toLowerCase() === name) : undefined;
}
