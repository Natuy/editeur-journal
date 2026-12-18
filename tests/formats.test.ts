import { describe, expect, it } from 'vitest';
import { contentHeightMm, FACE_LAYOUT, formatCssVars, FORMATS, mmToPx, pageRule, pxToMm } from '../src/config/formats';

describe('formats', () => {
  it('declares A4 and A5 in millimetres', () => {
    expect([FORMATS.A4.widthMm, FORMATS.A4.heightMm]).toEqual([210, 297]);
    expect([FORMATS.A5.widthMm, FORMATS.A5.heightMm]).toEqual([148, 210]);
  });

  it('converts CSS pixels and millimetres both ways', () => {
    expect(mmToPx(25.4)).toBeCloseTo(96, 10);
    expect(pxToMm(96)).toBeCloseTo(25.4, 10);
    expect(pxToMm(mmToPx(297))).toBeCloseTo(297, 10);
  });

  it('derives the content height from the margins', () => {
    const m = FACE_LAYOUT.marginMm;
    expect(contentHeightMm(FORMATS.A4)).toBe(297 - m.top - m.bottom);
  });

  it('publishes the format as CSS variables and an @page rule', () => {
    expect(formatCssVars(FORMATS.A5)['--face-w']).toBe('148mm');
    expect(formatCssVars(FORMATS.A5)['--face-h']).toBe('210mm');
    expect(pageRule(FORMATS.A4)).toContain('@page { size: 210mm 297mm; margin: 0; }');
    expect(pageRule(FORMATS.A4)).toContain('@page flap { size: 164mm 297mm; margin: 0; }');
  });
});
