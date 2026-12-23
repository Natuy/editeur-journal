import { TEMPLATES, type Template } from '../config/formats';
import type { ReplacementLine } from '../model/hub';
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
  // The return sheet tells which locations of the hub get a new sheet, before its Consigne de tourne.
  const replacements = useRender().pack.replacements;
  const note = replacements && replacements.sheetId === sheet.id && faceIndex === 0 ? <ReplacementNote lines={replacements.lines} /> : undefined;
  const hint = note && face.blocks[face.blocks.length - 1]?.type === 'turnHint' ? face.blocks.length - 1 : face.blocks.length;
  return (
    <article class={classes.join(' ')} data-face-id={face.id} data-size={template.size}>
      <div class="face-content">
        <div class="face-flow">
          {template.title && <h2 class="flap-title">{template.title}</h2>}
          <FaceContext.Provider value={{ sheet, faceIndex }}>
            {face.blocks.slice(0, hint).map((b) => (
              <BlockView key={b.id} block={b} />
            ))}
            {note}
            {face.blocks.slice(hint).map((b) => (
              <BlockView key={b.id} block={b} />
            ))}
          </FaceContext.Provider>
        </div>
      </div>
      {footer && <div class="folio">{footer}</div>}
    </article>
  );
}

/** Consigne generated from the replacement sheets of an expedition. */
function ReplacementNote({ lines }: { lines: ReplacementLine[] }) {
  const hub = useRender().pack.hubName;
  return (
    <div class="rules-box replacement-note">
      {lines.map((l, i) => (
        <p key={i}>
          {l.condition ? (
            <>
              Si tu as <b>{l.condition}</b>, remplace
            </>
          ) : (
            'Remplace'
          )}{' '}
          la feuille du <b>Lieu {l.number}</b> ({l.name}) par la nouvelle feuille de cette expédition.
        </p>
      ))}
      <p>
        L’ancienne feuille attend dans la pochette{hub ? ` de ${hub}` : ' du hub'}. Quand tu quittes la ville pour de bon, remets chaque feuille dans son pack.
      </p>
    </div>
  );
}
