import { describe as group, expect, it } from 'vitest';
import { computeOverflow, describe } from '../src/layout/overflow';

group('computeOverflow', () => {
  it('fits when the content is shorter than the box', () => {
    const r = computeOverflow(500, 1000, 271);
    expect(r.fits).toBe(true);
    expect(r.overflowMm).toBe(0);
    expect(r.usedMm).toBeCloseTo(135.5);
  });

  it('reports the overflow in millimetres, whatever the scale', () => {
    // Same face measured at zoom 1 and at zoom 0.5.
    const full = computeOverflow(1100, 1000, 271);
    const half = computeOverflow(550, 500, 271);
    expect(full.fits).toBe(false);
    expect(full.overflowMm).toBeCloseTo(27.1);
    expect(half.overflowMm).toBeCloseTo(full.overflowMm);
  });

  it('ignores sub-pixel noise', () => {
    expect(computeOverflow(1000.4, 1000, 271).fits).toBe(true);
    expect(computeOverflow(1000.6, 1000, 271).fits).toBe(false);
  });
});

group('describe', () => {
  it('says « tient » with the remaining space', () => {
    expect(describe(computeOverflow(500, 1000, 271))).toBe('tient · reste 135,5 mm');
  });

  it('says « dépasse de X mm », rounded up', () => {
    expect(describe(computeOverflow(1100, 1000, 271))).toBe('dépasse de 27,1 mm');
    expect(describe(computeOverflow(1000.6, 1000, 271))).toBe('dépasse de 0,2 mm');
  });
});
