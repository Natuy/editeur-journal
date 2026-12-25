/** Pages of an open spread on screen: side by side, or one under the other when there is no room. */

/** Below this width, px, two pages side by side would be too small to use. */
const SIDE_BY_SIDE_MIN = 600;

/** Whether the pages of a spread go one under the other in this width (0: not measured yet). */
export function stacksPages(availablePx: number, pages: number): boolean {
  return pages > 1 && availablePx > 0 && availablePx < SIDE_BY_SIDE_MIN;
}
