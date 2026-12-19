/**
 * Graphe des repères: one lane per repère, the steps in reading order
 * across; a filled node where it is obtained, a ring where it is asked
 * for, an arrow from the one to the other. Lanes with a problem first.
 */
import { useMemo, useState } from 'preact/hooks';
import { buildCampaignLandmarkGraph, buildLandmarkGraph, STATUS_LABELS, type GraphColumn, type LandmarkLane, type LandmarkStatus } from '../../model/landmarkgraph';
import { columnLabel } from '../../model/stepmap';
import * as actions from '../actions';
import { showCampaignPack } from '../campaign';
import { getState, useStore } from '../store';

/** Opens the step (or the face, for a hub) of a column, in its pack. */
function openColumn(col: GraphColumn): void {
  const s = getState();
  if (s.campaign && col.pack !== s.history.present.id) {
    const index = s.campaign.entries.findIndex((e) => e.history.present.id === col.pack);
    if (index < 0) return;
    showCampaignPack(index);
  }
  if (col.wholeFace) actions.showFace(col.sheetId, col.faceIndex);
  else actions.selectBlock(col.stepId);
}

const LABEL_W = 230;
const COL_W = 30;
const LANE_H = 40;
const HEAD_H = 46;
const R = 8;

const ORDER: LandmarkStatus[] = ['missing', 'early', 'useless', 'unused', 'thread'];
const USE_LABELS = { gives: 'obtenu', requires: 'demandé', consumes: 'consommé' };

export function LandmarkPage() {
  const pack = useStore((s) => s.history.present);
  const campaign = useStore((s) => s.campaign);
  const [whole, setWhole] = useState(false);
  const inCampaign = !!campaign && campaign.entries.length > 1 && whole;
  const graph = useMemo(
    () =>
      inCampaign ? buildCampaignLandmarkGraph(campaign!.entries.map((e, i) => (i === campaign!.current ? pack : e.history.present))) : buildLandmarkGraph(pack),
    [pack, campaign, inCampaign],
  );
  const lanes = [...graph.lanes].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.nodes[0]?.column ?? 1e9) - (b.nodes[0]?.column ?? 1e9),
  );
  const { columns } = graph;
  const width = LABEL_W + Math.max(1, columns.length) * COL_W + 10;
  const height = HEAD_H + lanes.length * LANE_H + 6;
  const x = (c: number) => LABEL_W + c * COL_W + COL_W / 2;
  const groups = columns.reduce<{ title: string; from: number; to: number }[]>((acc, col, i) => {
    const last = acc[acc.length - 1];
    if (last?.title === col.group) last.to = i;
    else acc.push({ title: col.group, from: i, to: i });
    return acc;
  }, []);
  const problems = lanes.filter((l) => l.status !== 'thread').length;

  return (
    <div class="page">
      <section class="landmark-graph" aria-label="Graphe des repères">
        <h2>Graphe des repères</h2>
        {campaign && campaign.entries.length > 1 && (
          <div class="segmented" role="group" aria-label="Étendue du graphe">
            <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)}>
              Ce pack
            </button>
            <button type="button" aria-pressed={whole} onClick={() => setWhole(true)}>
              Campagne
            </button>
          </div>
        )}
        <p class="lede">
          Une ligne par repère, les étapes dans l'ordre de lecture. <span class="lg-key lg-key--gives" /> obtenu,{' '}
          <span class="lg-key lg-key--requires" /> demandé, <span class="lg-key lg-key--consumes" /> consommé ; la flèche part de l'étape qui le
          donne vers celle qui le demande. Lu dans les effets des étapes. Clique un point pour ouvrir l'étape.
          {inCampaign && ' Mode campagne : les packs à la suite, seulement les repères utilisés dans plusieurs packs ; une flèche en pointillés passe d’un pack à l’autre.'}
        </p>
        <p class="checks-summary">
          {lanes.length} repère{lanes.length > 1 ? 's' : ''} ·{' '}
          {problems ? `${problems} à revoir (en haut, en rouge)` : 'chaque repère obtenu est demandé ensuite'}
          {inCampaign && ` · ${lanes.reduce((n, l) => n + l.edges.filter((e) => e.cross).length, 0)} flèche(s) entre packs`}
        </p>
        {lanes.length === 0 ? (
          <p class="map-note">{inCampaign ? 'Aucun repère n’est utilisé dans plusieurs packs de la campagne.' : 'Aucun repère déclaré : ajoute-en dans « Données du pack ».'}</p>
        ) : (
          <div class="lg-scroll">
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Repères obtenus et demandés par étape">
              <defs>
                <marker id="lg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" class="lg-arrowhead" />
                </marker>
              </defs>
              {groups.map((g) => (
                <g key={g.title + g.from}>
                  <rect x={LABEL_W + g.from * COL_W + 1} y={2} width={(g.to - g.from + 1) * COL_W - 2} height={16} rx={3} class="lg-group" />
                  <text x={LABEL_W + ((g.from + g.to + 1) * COL_W) / 2} y={14} class="lg-group-text">
                    {g.title}
                  </text>
                </g>
              ))}
              {columns.map((col, i) => (
                <g key={col.pack + col.stepId} class="lg-col" onClick={() => openColumn(col)}>
                  <title>
                    {columnLabel(col)} {col.title}
                  </title>
                  <line x1={x(i)} x2={x(i)} y1={HEAD_H - 6} y2={height} class="lg-col-line" />
                  <text x={x(i)} y={36} class="lg-col-text">
                    {columnLabel(col)}
                  </text>
                </g>
              ))}
              {lanes.map((lane, li) => (
                <Lane key={lane.id} lane={lane} y={HEAD_H + li * LANE_H + LANE_H / 2 + 6} x={x} columns={columns} />
              ))}
            </svg>
          </div>
        )}
      </section>
    </div>
  );
}

function Lane({ lane, y, x, columns }: { lane: LandmarkLane; y: number; x: (c: number) => number; columns: GraphColumn[] }) {
  const bad = lane.status !== 'thread';
  return (
    <g class={`lg-lane lg-lane--${lane.status}`}>
      <line x1={LABEL_W - 4} x2={x(columns.length - 1) + COL_W / 2} y1={y} y2={y} class="lg-lane-line" />
      <text x={4} y={bad ? y - 3 : y + 4} class="lg-name">
        {lane.name.length > 30 ? `${lane.name.slice(0, 29)}…` : lane.name}
      </text>
      {bad && (
        <text x={4} y={y + 11} class="lg-status">
          {STATUS_LABELS[lane.status]}
        </text>
      )}
      {lane.edges.map((e) => {
        const x1 = x(e.from);
        const x2 = x(e.to);
        const lift = Math.min(LANE_H / 2 - 2, 6 + (x2 - x1) / 12);
        return <path key={`${e.from}-${e.to}`} d={`M ${x1} ${y - R} C ${x1} ${y - R - lift}, ${x2} ${y - R - lift}, ${x2} ${y - R}`} class={`lg-edge${e.cross ? ' lg-edge--cross' : ''}`} marker-end="url(#lg-arrow)" />;
      })}
      {lane.nodes.map((n) => {
        const col = columns[n.column];
        const kind = n.uses.includes('gives') ? (n.uses.length > 1 ? 'both' : 'gives') : n.uses.includes('consumes') ? 'consumes' : 'requires';
        return (
          <g key={n.column} class={`lg-node lg-node--${kind}`} onClick={() => openColumn(col)}>
            <title>
              {lane.name} : {n.uses.map((u) => USE_LABELS[u]).join(' et ')} en {columnLabel(col)} {col.title}
            </title>
            <circle cx={x(n.column)} cy={y} r={R} />
            <text x={x(n.column)} y={y + 3.5}>
              {kind === 'gives' ? '+' : kind === 'both' ? '±' : kind === 'consumes' ? '−' : 'si'}
            </text>
          </g>
        );
      })}
    </g>
  );
}
