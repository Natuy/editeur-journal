/**
 * Graphe des repères: for each repère, the steps where it is obtained and
 * where it is required (or consumed), with an arrow from the obtaining step
 * to each step that asks for it. Read from the declared effects, counted
 * with their step as on the Carte des étapes (a hub: by face).
 *
 * The campaign mode puts the packs one after the other (hub, then its
 * expeditions) and keeps the repères used in more than one pack: a repère
 * obtained in the hub and required in an expedition draws an arrow
 * between the two packs.
 */
import { shortTitleOf } from './campaign';
import { ownEffects } from './hub';
import { mapUnits, type MapColumn } from './stepmap';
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
  /** From one pack to another (campaign mode). */
  cross?: boolean;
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

/** A column of the graph, with the pack it belongs to (campaign mode). */
export type GraphColumn = MapColumn & { pack: string };

export interface LandmarkGraph {
  columns: GraphColumn[];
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

/** A lane: the uses of a landmark of `owner` in the columns, its own (no pack in the target) or another pack's. */
function lane(id: string, name: string, owner: string, columns: GraphColumn[], perStep: Effect[][]): LandmarkLane {
  const nodes: LandmarkNode[] = [];
  perStep.forEach((effects, column) => {
    const here = columns[column].pack;
    const uses = [
      ...new Set(
        effects.filter((e) => e.target.kind === 'landmark' && e.target.id === id && (e.target.pack ?? here) === owner).map((e) => USE[e.verb]),
      ),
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
    else edges.push({ from, to: ask.column, ...(columns[from].pack !== columns[ask.column].pack ? { cross: true } : {}) });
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
  return { id: `${owner}/${id}`, name, nodes, edges, status };
}

export function buildLandmarkGraph(pack: Pack): LandmarkGraph {
  const units = mapUnits(pack);
  const columns = units.map((u) => ({ ...u.column, pack: pack.id }));
  const perStep = units.map((u) => effectsOf(u.blocks));
  return { columns, lanes: pack.data.landmarks.map((l) => lane(l.id, l.name, pack.id, columns, perStep)) };
}

/**
 * The packs of the campaign one after the other, in the order given (the
 * hub before its expeditions); only the repères used in more than one pack,
 * and only the packs they go through.
 * A column's group is its pack's short title.
 */
export function buildCampaignLandmarkGraph(packs: Pack[]): LandmarkGraph {
  const columns: GraphColumn[] = [];
  const perStep: Effect[][] = [];
  for (const pack of packs)
    for (const u of mapUnits(pack)) {
      columns.push({ ...u.column, group: shortTitleOf(pack), pack: pack.id });
      perStep.push(effectsOf(u.blocks));
    }
  const lanes = packs
    .flatMap((pack) => pack.data.landmarks.map((l) => lane(l.id, `${l.name} (${shortTitleOf(pack)})`, pack.id, columns, perStep)))
    .filter((l) => new Set(l.nodes.map((n) => columns[n.column].pack)).size > 1);
  // The packs no shared repère goes through are left out (Creuxval, before the hub).
  const used = new Set(lanes.flatMap((l) => l.nodes.map((n) => columns[n.column].pack)));
  if (used.size < packs.length && used.size) return buildCampaignLandmarkGraph(packs.filter((p) => used.has(p.id)));
  return { columns, lanes };
}

export const STATUS_LABELS: Record<LandmarkStatus, string> = {
  thread: 'Fil narratif',
  useless: 'Obtenu, jamais demandé : ne sert à rien',
  missing: 'Demandé, jamais obtenu',
  early: 'Demandé avant de pouvoir être obtenu',
  unused: 'Déclaré, jamais utilisé',
};
