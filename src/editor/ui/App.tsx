import { useEffect } from 'preact/hooks';
import { applyFormat } from '../../config/formats';
import { packFormat } from '../../model/pack';
import * as actions from '../actions';
import { getState, PANEL_WIDTH, useStore } from '../store';
import { AddSheetDialogs } from './AddSheet';
import { Canvas } from './Canvas';
import { Inspector } from './Inspector';
import { OnlineDialogs } from './Online';
import { PackRender } from './PackRender';
import { Palette } from './Palette';
import { Toolbar } from './Toolbar';
import { Tree } from './Tree';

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

export function App() {
  const format = useStore((s) => packFormat(s.history.present));
  useEffect(() => applyFormat(format), [format]);
  const collapsed = useStore((s) => s.treeCollapsed);
  const palette = useStore((s) => s.paletteOpen && s.page === undefined && !!(s.selectedBlockId || s.activeFaceId));
  const panelWidth = useStore((s) => s.panelWidth);
  // Generated pages (tools, test mode) have nothing to set in the parameter column: they take its room.
  const page = useStore((s) => s.page);
  const noPanel = page !== undefined;
  return (
    <>
      <div class={`app${collapsed ? ' app--tree-collapsed' : ''}${noPanel ? ' app--no-panel' : ''}${page === 'play' ? ' app--play' : ''}${palette ? ' app--palette' : ''}`} style={{ '--panel-w': `${panelWidth}px` }}>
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
          {!collapsed && <Tree />}
        </aside>
        {!noPanel && <Palette />}
        <main class="center">
          <Canvas />
        </main>
        <aside class="right">
          <PanelResizer />
          <div class="right-scroll">
            <Inspector />
          </div>
        </aside>
        <Notice />
        <OnlineDialogs />
      <AddSheetDialogs />
      </div>
      <PackRender />
    </>
  );
}
