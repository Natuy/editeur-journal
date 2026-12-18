/**
 * Paths to a value inside a block's parameters: « text », « items.2.text »,
 * « items.2.sub.1 ». Used to edit one text of a component in place.
 */

export function getPath(params: object, path: string): unknown {
  let value: unknown = params;
  for (const key of path.split('.')) {
    if (value == null || typeof value !== 'object') return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

/**
 * The parameter patch that sets `value` at `path`: the top-level parameter,
 * copied with the change. The parameters themselves are not modified.
 */
export function patchAt(params: object, path: string, value: unknown): Record<string, unknown> {
  const [top, ...rest] = path.split('.');
  const set = (target: unknown, keys: string[]): unknown => {
    if (!keys.length) return value;
    const [key, ...more] = keys;
    const copy: Record<string, unknown> = Array.isArray(target) ? ([...target] as unknown as Record<string, unknown>) : { ...(target as object) };
    copy[key] = set(copy[key], more);
    return copy;
  };
  return { [top]: set((params as Record<string, unknown>)[top], rest) };
}
