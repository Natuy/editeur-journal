/**
 * Graphe des repères: for each repère, the steps where it is obtained and
 * where it is required (or consumed), with an arrow from the obtaining step
 * to each step that asks for it. Read from the declared effects, counted
 * with their step as on the Carte des étapes.
 */
import { ownEffects } from './hub';
import { stepUnits, type MapColumn } from './stepmap';
import type { Block, Effect, Pack } from './types';

export type LandmarkUse = 'gives' | 'requires' | 'consumes';

export interface LandmarkNode {
  /** Column (step) index. */
  column: number;
  uses: LandmarkUse[];
}

export interface LandmarkEdge {
  from: number;
  to: number;
}

/**
 * - thread: obtained, then asked for;
 * - useless: obtained, never asked for;
 * - missing: asked for, never obtained;
 * - early: asked for before it can be obtained (on some path);
 * - unused: declared, used nowhere.
 */
export type LandmarkStatus = 'thread' | 'useless' | 'missing' | 'early' | 'unused';

export interface LandmarkLane {
  id: string;
  name: string;
  nodes: LandmarkNode[];
  edges: LandmarkEdge[];
  status: LandmarkStatus;
}

export interface LandmarkGraph {
  columns: MapColumn[];
  lanes: LandmarkLane[];
}

function effectsOf(blocks: Block[]): Effect[] {
  const out: Effect[] = [];
  const visit = (b: Block) => {
    out.push(...ownEffects(b));
    b.children?.forEach(visit);
  };
  blocks.forEach(visit);
  return out;
}

const USE: Record<Effect['verb'], LandmarkUse> = {
  gives: 'gives',
  givesMaybeRemoves: 'gives',
  requires: 'requires',
  consumes: 'consumes',
};

export function buildLandmarkGraph(pack: Pack): LandmarkGraph {
  const units = stepUnits(pack);
  const columns = units.map((u) => u.column);
  const perStep = units.map((u) => effectsOf(u.blocks));
  const lanes = pack.data.landmarks.map((landmark): LandmarkLane => {
    const nodes: LandmarkNode[] = [];
    perStep.forEach((effects, column) => {
      const uses = [
        ...new Set(effects.filter((e) => e.target.kind === 'landmark' && e.target.id === landmark.id).map((e) => USE[e.verb])),
      ];
      if (uses.length) nodes.push({ column, uses });
    });
    const gives = nodes.filter((n) => n.uses.includes('gives')).map((n) => n.column);
    const asks = nodes.filter((n) => n.uses.some((u) => u !== 'gives'));
    // Each ask comes from the nearest obtaining step before it.
    const edges: LandmarkEdge[] = [];
    let early = false;
    for (const ask of asks) {
      const from = gives.filter((g) => g < ask.column).pop();
      if (from === undefined) early = true;
      else edges.push({ from, to: ask.column });
    }
    const status: LandmarkStatus = !nodes.length
      ? 'unused'
      : !gives.length
        ? 'missing'
        : !asks.length
          ? 'useless'
          : early
            ? 'early'
            : 'thread';
    return { id: landmark.id, name: landmark.name, nodes, edges, status };
  });
  return { columns, lanes };
}

export const STATUS_LABELS: Record<LandmarkStatus, string> = {
  thread: 'Fil narratif',
  useless: 'Obtenu, jamais demandé : ne sert à rien',
  missing: 'Demandé, jamais obtenu',
  early: 'Demandé avant de pouvoir être obtenu',
  unused: 'Déclaré, jamais utilisé',
};
