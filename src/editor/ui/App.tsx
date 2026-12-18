import { useEffect } from 'preact/hooks';
import { applyFormat, FORMATS } from '../../config/formats';
import { useStore } from '../store';
import { Canvas } from './Canvas';
import { Inspector } from './Inspector';
import { PackRender } from './PackRender';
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

export function App() {
  const formatId = useStore((s) => s.formatId);
  useEffect(() => applyFormat(FORMATS[formatId]), [formatId]);
  return (
    <>
      <div class="app">
        <Toolbar />
        <aside class="left">
          <Tree />
        </aside>
        <main class="center">
          <Canvas />
        </main>
        <aside class="right">
          <Inspector />
        </aside>
        <Notice />
      </div>
      <PackRender />
    </>
  );
}
