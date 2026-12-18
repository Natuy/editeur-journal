/** Pack tree: pack, then sheets (drag to reorder), then their faces. */
import { useState } from 'preact/hooks';
import { TEMPLATES } from '../../config/formats';
import { formatDays } from '../../model/pack';
import type { Sheet } from '../../model/types';
import * as actions from '../actions';
import { useStore } from '../store';

/** Buttons of a sheet's views (faces, or open spreads). */
function ViewButtons({ sheet }: { sheet: Sheet }) {
  const view = useStore((s) => (s.page ? undefined : s.view));
  const overflow = useStore((s) => s.overflow);
  return (
    <ul>
      {actions.viewFaces(sheet.template).map((faces, v) => {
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
  );
}

/** One-face sheet shown as a single button (flaps). */
function FlapButton({ sheet, label }: { sheet: Sheet; label: string }) {
  const view = useStore((s) => (s.page ? undefined : s.view));
  const overflow = useStore((s) => s.overflow);
  const current = view?.sheetId === sheet.id;
  const bad = overflow.get(sheet.faces[0].id)?.fits === false;
  return (
    <button
      type="button"
      class={`tree-view tree-flap${current ? ' current' : ''}${bad ? ' bad' : ''}`}
      aria-current={current ? 'page' : undefined}
      onClick={() => actions.showView({ sheetId: sheet.id, view: 0 })}
    >
      {label}
      {bad && <span class="dot" title="Le rabat dépasse" aria-label="dépasse" />}
    </button>
  );
}

export function Tree() {
  const pack = useStore((s) => s.history.present);
  const view = useStore((s) => s.view);
  const dataPanel = useStore((s) => s.dataPanel);
  const page = useStore((s) => s.page);
  const selected = useStore((s) => s.selectedBlockId);
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  return (
    <nav class="tree" aria-label="Arborescence du pack">
      <button type="button" class={`tree-pack${view || dataPanel || page ? '' : ' current'}`} onClick={actions.showPack}>
        <small>Pack {pack.number}</small>
        {pack.title || 'Sans titre'}
      </button>
      <button type="button" class={`tree-data${dataPanel && !selected && !page ? ' current' : ''}`} onClick={actions.showData}>
        Données du pack
        <small>
          {pack.data.landmarks.length} repères · {pack.data.quests.length} quêtes
        </small>
      </button>
      <div class="tree-pages">
        <button type="button" class={`tree-page${page === 'map' ? ' current' : ''}`} onClick={() => actions.showPage('map')}>
          Carte des étapes
        </button>
        <button type="button" class={`tree-page${page === 'landmarks' ? ' current' : ''}`} onClick={() => actions.showPage('landmarks')}>
          Graphe des repères
        </button>
        <button type="button" class={`tree-page${page === 'balance' ? ' current' : ''}`} onClick={() => actions.showPage('balance')}>
          Équilibrage
        </button>
        <button type="button" class={`tree-page${page === 'checks' ? ' current' : ''}`} onClick={() => actions.showPage('checks')}>
          Contrôles
        </button>
        <button
          type="button"
          class={`tree-page${page === 'text' ? ' current' : ''}`}
          title="Relire, rechercher et remplacer dans tout le pack (Ctrl+Maj+F)"
          onClick={() => actions.showPage('text')}
        >
          Texte du pack
        </button>
      </div>
      <div class="tree-folder">
        <div class="tree-sheet-head">
          <span>
            Chemise <small>· 4 faces à rôle fixe</small>
          </span>
        </div>
        <ViewButtons sheet={pack.folder} />
      </div>
      <ol class="tree-sheets">
        {pack.sheets.map((sheet, index) => {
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
              <ViewButtons sheet={sheet} />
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
      <FlapButton sheet={pack.questFlap} label="Rabat quêtes" />
      <FlapButton sheet={pack.characterFlap} label="Rabat personnage (commun)" />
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
