/**
 * Compact layout: on a phone, or a window too narrow for the three columns,
 * the editor shows one pane at a time (tree, faces, parameters), chosen by
 * the tabs at the bottom. The breakpoint is written here only: the
 * stylesheet follows the class `app--compact`.
 */
import { useEffect, useState } from 'preact/hooks';

export const COMPACT_QUERY = '(max-width: 900px)';

const media = (): MediaQueryList | undefined => globalThis.matchMedia?.(COMPACT_QUERY);

export const isCompact = (): boolean => media()?.matches ?? false;

/** Follows the window: a phone turned, a window resized. */
export function useCompact(): boolean {
  const [compact, setCompact] = useState(isCompact);
  useEffect(() => {
    const m = media();
    if (!m) return;
    const update = () => setCompact(m.matches);
    update();
    m.addEventListener('change', update);
    return () => m.removeEventListener('change', update);
  }, []);
  return compact;
}
