import { TEMPLATES, type Template } from '../config/formats';
import { folio } from '../model/pack';
import type { Sheet } from '../model/types';
import { BlockView } from './Blocks';

export interface FaceProps {
  sheet: Sheet;
  faceIndex: number;
  /** Position in a spread shown open (double sheet, faces 2–3). */
  side?: 'left' | 'right';
}

/**
 * One face: a fixed block of the configured format. `.face-content` is the
 * box the content must fit in; `.face-flow` is what the overflow check measures.
 */
export function Face({ sheet, faceIndex, side }: FaceProps) {
  const face = sheet.faces[faceIndex];
  const classes = ['face'];
  if (side) classes.push(`face--${side}`);
  const template: Template = TEMPLATES[sheet.template];
  if (template.flap) classes.push('face--flap');
  const footer = folio(sheet, faceIndex);
  return (
    <article class={classes.join(' ')} data-face-id={face.id}>
      <div class="face-content">
        <div class="face-flow">
          {template.title && <h2 class="flap-title">{template.title}</h2>}
          {face.blocks.map((b) => (
            <BlockView key={b.id} block={b} />
          ))}
        </div>
      </div>
      {footer && <div class="folio">{footer}</div>}
    </article>
  );
}
