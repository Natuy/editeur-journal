import { describe, expect, it } from 'vitest';
import { fitZoom } from '../src/editor/zoom';

describe('zoom « Ajuster »', () => {
  it('fits one A4 face, or an open spread, in the width available', () => {
    // An A4 face is 210 mm ≈ 793.7 px at 100 %.
    expect(fitZoom(800, 210)).toBe(1);
    expect(fitZoom(800, 420)).toBe(0.5);
    expect(fitZoom(600, 210) * 210 * (96 / 25.4)).toBeLessThanOrEqual(600);
  });

  it('stays between 25 % and 150 %, and falls back to 75 % before the width is known', () => {
    expect(fitZoom(5000, 210)).toBe(1.5);
    expect(fitZoom(100, 420)).toBe(0.25);
    expect(fitZoom(0, 210)).toBe(0.75);
  });
});
