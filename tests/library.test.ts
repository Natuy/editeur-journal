import { describe, expect, it } from 'vitest';
import { richTexts } from '../src/model/effects';
import { parseGame, serializeGame, defaultGame } from '../src/model/game';
import { addToLibrary, blockItem, defeatItem, instantiate, instantiateDefeat } from '../src/model/library';
import { allSheets, createPack } from '../src/model/pack';
import type { Block } from '../src/model/types';
import { examplePack } from '../src/samples/creuxval/pack';

function find(type: string): Block {
  for (const s of allSheets(examplePack())) for (const f of s.faces) for (const b of f.blocks) {
    const hit = [b, ...(b.children ?? [])].find((x) => x.type === type);
    if (hit) return hit;
  }
  throw new Error(type);
}

describe('bibliothèque de modèles', () => {
  it('keeps an enemy free of the pack it came from, and places it in another pack', () => {
    const source = examplePack();
    const enemy = allSheets(source).flatMap((s) => s.faces.flatMap((f) => f.blocks)).find((b) => b.type === 'enemy')!;
    const item = blockItem(enemy, 'Ver-Chantre', source);
    if (item.kind !== 'block') throw new Error();
    const json = JSON.stringify(item.block);
    // No id of the source pack data is left.
    for (const id of [...source.data.landmarks, ...source.data.tracks, ...source.data.resources].map((x) => x.id)) expect(json).not.toContain(`"${id}"`);
    expect(item.block.effects).toBeUndefined();

    const other = createPack();
    const placed = instantiate(item, other);
    expect(placed.id).not.toBe(enemy.id);
    expect(placed.type).toBe('enemy');
    expect((placed.params as { name: string }).name).toBe((enemy.params as { name: string }).name);
    // Back in the source pack: keywords are linked again by name.
    const again = instantiate(item, source);
    const linked = richTexts(again).flat().filter((i) => i.type === 'keyword' && i.ref);
    const original = richTexts(enemy).flat().filter((i) => i.type === 'keyword' && i.ref);
    expect(linked.length).toBe(original.length);
  });

  it('keeps encarts de défaite and stores the library in the game file', () => {
    const source = examplePack();
    const defeat = source.data.defeats[0];
    let lib = addToLibrary([], defeatItem(defeat, source));
    lib = addToLibrary(lib, defeatItem(defeat, source));
    expect(lib).toHaveLength(1);
    const box = find('consequences');
    lib = addToLibrary(lib, blockItem(box, 'Conséquences', source));
    const game = parseGame(serializeGame({ ...defaultGame(), library: lib }));
    expect(game.library).toHaveLength(2);
    const d = game.library.find((x) => x.kind === 'defeat')!;
    if (d.kind !== 'defeat') throw new Error();
    const copy = instantiateDefeat(d, createPack());
    expect(copy.title).toBe(defeat.title);
    expect(copy.id).not.toBe(defeat.id);
    // Older game files have no library.
    const old = JSON.parse(serializeGame(defaultGame()));
    delete old.game.library;
    expect(parseGame(JSON.stringify(old)).library).toEqual([]);
  });
});
