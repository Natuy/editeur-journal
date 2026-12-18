import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FORMATS } from '../src/config/formats';

// Architecture rules 1 and 2: the component stylesheet uses print or relative
// units only, and never writes a face dimension.
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('components.css', () => {
  it('uses no pixel unit', () => {
    expect(css.match(/\d(\.\d+)?px\b/g)).toBeNull();
  });

  it('hard-codes no format dimension', () => {
    for (const f of Object.values(FORMATS)) {
      expect(css).not.toContain(`${f.widthMm}mm`);
      expect(css).not.toContain(`${f.heightMm}mm`);
    }
  });
});
