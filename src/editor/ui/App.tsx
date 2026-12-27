import { useEffect, useRef } from 'preact/hooks';
import { applyFormat } from '../../config/formats';
import { packFormat } from '../../model/pack';
import { CATALOG } from '../../model/catalog';
import { findBlock } from '../../model/pack';
import * as actions from '../actions';
import { useCompact } from '../compact';
import { getState, PANEL_WIDTH, useStore, type Pane } from '../store';
import { AddSheetDialogs } from './AddSheet';
import { Canvas } from './Canvas';
import { Inspector } from './Inspector';
import { OnlineDialogs } from './Online';
import { UniverseDialog } from './UniverseDialog';
import { PackRender } from './PackRender';
import { Palette } from './Palette';
import { Toolbar } from './Toolbar';
import { TOOLS, Tree } from './Tree';

function Notice() {
  const notice = useStore((s) => s.notice);
  if (!notice) return null;
  return (
    <div key={notice.id} class={`notice notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
      {notice.text}
    </div>
  );
}

/** Drag handle on the edge of the parameter column: drag to widen or narrow it. */
function PanelResizer() {
  const width = useStore((s) => s.panelWidth);
  const start = (e: PointerEvent) => {
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const w0 = getState().panelWidth;
    const move = (ev: PointerEvent) => actions.setPanelWidth(w0 + (x0 - ev.clientX));
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      actions.setPanelWidth(getState().panelWidth, true);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  };
  return (
    <div
      class="resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="Largeur de la colonne des paramètres"
      aria-valuenow={width}
      aria-valuemin={PANEL_WIDTH.min}
      aria-valuemax={PANEL_WIDTH.max}
      tabIndex={0}
      title="Glisser pour élargir ou réduire la colonne"
      onPointerDown={start}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') actions.setPanelWidth(width + 20, true);
        if (e.key === 'ArrowRight') actions.setPanelWidth(width - 20, true);
      }}
    />
  );
}

/** Compact layout: the selected component under the thumb, without leaving the face. */
function SelectionBar() {
  const id = useStore((s) => s.selectedBlockId);
  const pack = useStore((s) => s.history.present);
  const loc = id ? findBlock(pack, id) : undefined;
  if (!loc) return null;
  return (
    <div class="selection-bar" role="group" aria-label="Composant sélectionné">
      <strong>{CATALOG[loc.block.type].label}</strong>
      <button type="button" aria-label="Monter" disabled={loc.index === 0} onClick={() => actions.moveSelected(-1)}>
        ↑
      </button>
      <button type="button" aria-label="Descendre" disabled={loc.index === loc.list.length - 1} onClick={() => actions.moveSelected(1)}>
        ↓
      </button>
      <button type="button" onClick={actions.duplicateSelected}>
        Dupliquer
      </button>
      <button type="button" onClick={actions.removeSelected}>
        Supprimer
      </button>
    </div>
  );
}

/** Compact layout: one pane at a time, chosen here. */
function PaneTabs() {
  const pane = useStore((s) => s.pane);
  const page = useStore((s) => s.page);
  const tabs: { pane: Pane; label: string }[] = [
    { pane: 'tree', label: 'Pack' },
    { pane: 'faces', label: page === 'universes' ? 'Mes univers' : (TOOLS.find((t) => t.page === page)?.label ?? 'Faces') },
    { pane: 'panel', label: 'Paramètres' },
  ];
  return (
    <nav class="pane-tabs" aria-label="Panneaux">
      {tabs.map((t) => (
        <button
          key={t.pane}
          type="button"
          aria-current={pane === t.pane ? 'true' : undefined}
          // Generated pages have nothing to set, as with the three columns.
          disabled={t.pane === 'panel' && page !== undefined}
          onClick={() => actions.showPane(t.pane)}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

export function App() {
  const format = useStore((s) => packFormat(s.history.present));
  useEffect(() => applyFormat(format), [format]);
  const collapsed = useStore((s) => s.treeCollapsed);
  const palette = useStore((s) => s.paletteOpen && s.page === undefined && !!(s.selectedBlockId || s.activeFaceId));
  const panelWidth = useStore((s) => s.panelWidth);
  // Generated pages (tools, test mode) have nothing to set in the parameter column: they take its room.
  const page = useStore((s) => s.page);
  const noPanel = page !== undefined;
  const compact = useCompact();
  const pane = useStore((s) => s.pane);
  const selected = useStore((s) => s.selectedBlockId);
  const panelScroll = useRef<HTMLDivElement>(null);
  // Another component's parameters open at their top, not where the last ones were left.
  useEffect(() => {
    if (compact) panelScroll.current?.scrollTo(0, 0);
  }, [compact, selected]);
  return (
    <>
      <div class={`app${collapsed ? ' app--tree-collapsed' : ''}${noPanel ? ' app--no-panel' : ''}${page === 'play' ? ' app--play' : ''}${palette ? ' app--palette' : ''}${compact ? ` app--compact app--pane-${pane}` : ''}`} style={{ '--panel-w': `${panelWidth}px` }}>
        <Toolbar />
        <aside class="left">
          <button
            type="button"
            class="tree-toggle"
            aria-expanded={!collapsed}
            title={collapsed ? "Déplier l'arborescence" : "Replier l'arborescence"}
            onClick={actions.toggleTree}
          >
            {collapsed ? '»' : '«'}
          </button>
          {(compact || !collapsed) && <Tree />}
        </aside>
        {!noPanel && <Palette />}
        <main class="center">
          <Canvas />
        </main>
        <aside class="right">
          <PanelResizer />
          <div class="right-scroll" ref={panelScroll}>
            <Inspector />
          </div>
        </aside>
        {compact && page !== 'play' && (
          <div class="compact-bar">
            {pane === 'faces' && !palette && <SelectionBar />}
            <PaneTabs />
          </div>
        )}
        <Notice />
        <OnlineDialogs />
        <UniverseDialog />
      <AddSheetDialogs />
      </div>
      <PackRender />
    </>
  );
}
