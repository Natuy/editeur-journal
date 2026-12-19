import { TEMPLATES, type Template } from '../config/formats';
import { folio } from '../model/pack';
import type { Sheet } from '../model/types';
import { BlockView } from './Blocks';
import { FaceContext, useRender } from './context';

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
  if (template.size === 'flap') classes.push('face--flap');
  if (template.size === 'quest') classes.push('face--flap', 'face--quest');
  if (template.size === 'folder') classes.push('face--folder');
  const role = template.faceRoles?.[faceIndex];
  if (role) classes.push(`face--${role}`);
  const footer = folio(sheet, faceIndex);
  // « Ordre libre » of the pack, set in the pack sheet: printed at the end of the defeat face, as a line of rules.
  const freeOrder = useRender().pack.freeOrder.trim();
  // When the defeat face has its own rules box, the « ordre libre » closes the last one.
  const freeOrderIn = role === 'defeat' && freeOrder ? [...face.blocks].reverse().find((b) => b.type === 'rulesBox')?.id : undefined;
  return (
    <article class={classes.join(' ')} data-face-id={face.id} data-size={template.size}>
      <div class="face-content">
        <div class="face-flow">
          {template.title && <h2 class="flap-title">{template.title}</h2>}
          <FaceContext.Provider value={{ sheet, faceIndex, freeOrderIn }}>
            {face.blocks.map((b) => (
              <BlockView key={b.id} block={b} />
            ))}
          </FaceContext.Provider>
          {role === 'defeat' && freeOrder && !freeOrderIn && (
            <div class="rules-box free-order">
              <p>
                <b>Ordre libre</b> : {freeOrder}
              </p>
            </div>
          )}
        </div>
      </div>
      {footer && <div class="folio">{footer}</div>}
    </article>
  );
}
