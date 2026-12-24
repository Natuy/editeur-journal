/**
 * Carte des étapes, rendered as in the prototype: one column per step,
 * grouped by day; a line joins the first and last step of each row.
 * The same view will serve the web export (lot 5).
 */
import { useState } from 'preact/hooks';
import type { MapCell, MapColumn, StepMap as StepMapData } from '../model/stepmap';

const MARKS = {
  gives: { cls: 'g', text: '+', title: 'obtenu' },
  consumes: { cls: 'c', text: '−', title: 'consommé' },
  requires: { cls: 'r', text: 'si', title: 'requis, non consommé' },
  both: { cls: 'b', text: '±', title: 'obtenu puis peut-être perdu' },
} as const;

function Cell({ cell, note }: { cell: MapCell; note?: string }) {
  if (cell.kind === 'mark') {
    const m = MARKS[cell.mark];
    return (
      <i class={`map-mark map-mark--${m.cls}`} title={note ? `${m.title} : ${note}` : m.title}>
        {m.text}
      </i>
    );
  }
  const cls = cell.style === 'combat' ? ' map-chip--combat' : cell.style === 'quantity' ? ' map-chip--quantity' : '';
  return (
    <i class={`map-chip${cls}`} title={note}>
      {cell.text}
    </i>
  );
}

export function StepMapKey() {
  return (
    <div class="map-key">
      <span>
        <i class="map-mark map-mark--g">+</i>obtenu
      </span>
      <span>
        <i class="map-mark map-mark--c">−</i>consommé : dépensé ou perdu
      </span>
      <span>
        <i class="map-mark map-mark--r">si</i>requis : vérifié, on le garde
      </span>
      <span>
        <i class="map-mark map-mark--b">±</i>obtenu puis peut-être perdu
      </span>
      <span>
        <i class="map-chip">ND 8</i>test à faire
      </span>
      <span>
        <i class="map-chip map-chip--combat">Rampeur</i>combat
      </span>
    </div>
  );
}

/** Columns grouped by day: [« Jour 1 », 5]. */
function dayGroups(columns: MapColumn[]): { group: string; span: number }[] {
  const out: { group: string; span: number }[] = [];
  for (const c of columns) {
    const last = out[out.length - 1];
    if (last && last.group === c.group) last.span++;
    else out.push({ group: c.group, span: 1 });
  }
  return out;
}

export function StepMap({ map, onOpen }: { map: StepMapData; onOpen?: (column: MapColumn) => void }) {
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const { columns } = map;
  const starts = new Set(columns.filter((c, i) => i > 0 && columns[i - 1].group !== c.group).map((c) => c.stepId));
  const width = columns.length + 1;

  return (
    <div class="map-scroll">
      <table class="map-table">
        <thead>
          <tr class="map-days">
            <th class="map-label" />
            {dayGroups(columns).map((d, i) => (
              <th key={i} colSpan={d.span}>
                {d.group}
              </th>
            ))}
          </tr>
          <tr class="map-steps">
            <th class="map-label">{!columns.some((c) => c.wholeFace) ? 'Étape' : columns.every((c) => c.wholeFace || c.group === 'Départ') ? 'Face' : 'Étape ou face'}</th>
            {columns.map((c) => (
              <th key={c.stepId} class={starts.has(c.stepId) ? 'map-start' : undefined}>
                <button type="button" title={c.wholeFace ? c.title : `${c.label ?? `§${c.number}`} · ${c.title}`} onClick={() => onOpen?.(c)}>
                  {c.label ?? `§${c.number}`}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        {map.groups.map((g) => (
          <tbody key={g.title}>
            <tr class="map-group">
              <th colSpan={width}>
                <button type="button" aria-expanded={!folded[g.title]} onClick={() => setFolded({ ...folded, [g.title]: !folded[g.title] })}>
                  <span class="map-caret">{folded[g.title] ? '▸' : '▾'}</span>
                  {g.title}
                </button>
              </th>
            </tr>
            {!folded[g.title] &&
              g.rows.map((row) => {
                const filled = columns.map((c, i) => (row.cells.has(c.stepId) ? i : -1)).filter((i) => i >= 0);
                const lo = filled[0];
                const hi = filled[filled.length - 1];
                return (
                  <tr key={row.label}>
                    <th class="map-label">{row.label}</th>
                    {columns.map((c, i) => {
                      const cls = [starts.has(c.stepId) && 'map-start', hi > lo && i >= lo && i <= hi && 'map-line', i === lo && hi > lo && 'map-line--first', i === hi && hi > lo && 'map-line--last']
                        .filter(Boolean)
                        .join(' ');
                      const cell = row.cells.get(c.stepId);
                      return (
                        <td key={c.stepId} class={cls || undefined}>
                          {cell && <Cell cell={cell} note={row.notes?.get(c.stepId)} />}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
