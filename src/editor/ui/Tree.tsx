/** Pack tree: pack, then sheets (drag to reorder), then their faces. */
import { useState } from 'preact/hooks';
import { TEMPLATES } from '../../config/formats';
import { formatDays } from '../../model/pack';
import * as actions from '../actions';
import { useStore } from '../store';

export function Tree() {
  const pack = useStore((s) => s.history.present);
  const view = useStore((s) => s.view);
  const overflow = useStore((s) => s.overflow);
  const dataPanel = useStore((s) => s.dataPanel);
  const selected = useStore((s) => s.selectedBlockId);
  const flap = pack.questFlap;
  const flapCurrent = view?.sheetId === flap.id;
  const flapBad = overflow.get(flap.faces[0].id)?.fits === false;
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  return (
    <nav class="tree" aria-label="Arborescence du pack">
      <button type="button" class={`tree-pack${view || dataPanel ? '' : ' current'}`} onClick={actions.showPack}>
        <small>Pack {pack.number}</small>
        {pack.title || 'Sans titre'}
      </button>
      <button type="button" class={`tree-data${dataPanel && !selected ? ' current' : ''}`} onClick={actions.showData}>
        Données du pack
        <small>
          {pack.data.landmarks.length} repères · {pack.data.quests.length} quêtes
        </small>
      </button>
      <ol class="tree-sheets">
        {pack.sheets.map((sheet, index) => {
          const views = actions.viewFaces(sheet.template);
          return (
            <li
              key={sheet.id}
              class={`tree-sheet${dragged === sheet.id ? ' dragging' : ''}${dropIndex === index && dragged !== sheet.id ? ' drop-before' : ''}`}
              draggable
              onDragStart={(e) => {
                setDragged(sheet.id);
                e.dataTransfer?.setData('text/plain', sheet.id);
              }}
              onDragEnd={() => {
                setDragged(null);
                setDropIndex(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDropIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragged) {
                  const from = pack.sheets.findIndex((s) => s.id === dragged);
                  actions.moveSheet(dragged, from < index ? index - 1 : index);
                }
                setDragged(null);
                setDropIndex(null);
              }}
            >
              <div class="tree-sheet-head" title="Glisser pour réordonner">
                <span class="grip" aria-hidden="true">⋮⋮</span>
                <span>
                  {sheet.role === 'creation' ? 'Création' : formatDays(sheet.days)}
                  <small> · {TEMPLATES[sheet.template].id === 'double' ? 'double page' : 'simple page'}</small>
                </span>
              </div>
              <ul>
                {views.map((faces, v) => {
                  const bad = faces.some((f) => overflow.get(sheet.faces[f].id)?.fits === false);
                  const current = view?.sheetId === sheet.id && view.view === v;
                  return (
                    <li key={v}>
                      <button
                        type="button"
                        class={`tree-view${current ? ' current' : ''}${bad ? ' bad' : ''}`}
                        aria-current={current ? 'page' : undefined}
                        onClick={() => actions.showView({ sheetId: sheet.id, view: v })}
                      >
                        {actions.viewLabel(sheet.template, v)}
                        {bad && <span class="dot" title="Une face dépasse" aria-label="dépasse" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
        <li
          class={`tree-end${dropIndex === pack.sheets.length ? ' drop-before' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDropIndex(pack.sheets.length);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragged) actions.moveSheet(dragged, pack.sheets.length - 1);
            setDragged(null);
            setDropIndex(null);
          }}
        />
      </ol>
      <button
        type="button"
        class={`tree-view tree-flap${flapCurrent ? ' current' : ''}${flapBad ? ' bad' : ''}`}
        aria-current={flapCurrent ? 'page' : undefined}
        onClick={() => actions.showView({ sheetId: flap.id, view: 0 })}
      >
        Rabat quêtes
        {flapBad && <span class="dot" title="Le rabat dépasse" aria-label="dépasse" />}
      </button>
      <div class="tree-add">
        <button type="button" class="small" onClick={() => actions.addSheet('single')}>
          + Feuille simple
        </button>
        <button type="button" class="small" onClick={() => actions.addSheet('double')}>
          + Feuille double
        </button>
      </div>
    </nav>
  );
}
