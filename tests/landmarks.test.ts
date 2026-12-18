import { describe, expect, it } from 'vitest';
import { buildLandmarkGraph } from '../src/model/landmarkgraph';
import { examplePack } from '../src/samples/creuxval/pack';

describe('graphe des repères', () => {
  it('links each step that asks for a repère to the step that gives it', () => {
    const pack = examplePack();
    const graph = buildLandmarkGraph(pack);
    expect(graph.lanes).toHaveLength(pack.data.landmarks.length);
    expect(graph.lanes.every((l) => l.status === 'thread')).toBe(true);
    const nid = graph.lanes.find((l) => l.name === 'Nid alerté')!;
    expect(nid.edges).toHaveLength(1);
    const { from, to } = nid.edges[0];
    expect(graph.columns[to].number - graph.columns[from].number).toBe(1);
  });

  it('flags repères that serve nothing, are never obtained or are unused', () => {
    const pack = examplePack();
    pack.data.landmarks.push({ id: 'x1', name: 'Inutile', reminder: '', removable: false });
    const strip = (verbs: string[], id: string) => {
      for (const s of pack.sheets)
        for (const f of s.faces)
          for (const b of f.blocks) b.effects = b.effects?.filter((e) => !(e.target.id === id && verbs.includes(e.verb)));
    };
    const nid = pack.data.landmarks.find((l) => l.name === 'Nid alerté')!;
    const pompe = pack.data.landmarks.find((l) => l.name === 'Pompe réparée')!;
    strip(['requires', 'consumes'], nid.id);
    strip(['gives', 'givesMaybeRemoves'], pompe.id);
    const status = Object.fromEntries(buildLandmarkGraph(pack).lanes.map((l) => [l.name, l.status]));
    expect(status['Inutile']).toBe('unused');
    expect(status['Nid alerté']).toBe('useless');
    expect(status['Pompe réparée']).toBe('missing');
  });
});
