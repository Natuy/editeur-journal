import { Fragment } from 'preact';
import { TEMPLATES, type Template } from '../config/formats';
import type { ReplacementLine } from '../model/hub';
import { folio } from '../model/pack';
import type { Logo, Sheet } from '../model/types';
import { lookVars, wordsOf } from '../model/universe';
import { BlockView } from './Blocks';
import { FaceContext, useRender } from './context';

export interface FaceProps {
  sheet: Sheet;
  faceIndex: number;
  /** Position in a spread shown open (double sheet, faces 2–3). */
  side?: 'left' | 'right';
}

/** Title of a flap: a word of the universe. */
const FLAP_TITLES: Partial<Record<Sheet['template'], 'character' | 'quests'>> = { characterFlap: 'character', questFlap: 'quests' };

/**
 * One face: a fixed block of the configured format. `.face-content` is the
 * box the content must fit in; `.face-flow` is what the overflow check measures.
 */
export function Face({ sheet, faceIndex, side }: FaceProps) {
  const face = sheet.faces[faceIndex];
  const { data, pack } = useRender();
  const title = FLAP_TITLES[sheet.template];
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
  const replacements = pack.replacements;
  const note = replacements && replacements.sheetId === sheet.id && faceIndex === 0 ? <ReplacementNote lines={replacements.lines} /> : undefined;
  const hint = note && face.blocks[face.blocks.length - 1]?.type === 'turnHint' ? face.blocks.length - 1 : face.blocks.length;
  const { frames, boxes, logo } = data.universe.look;
  // Fixed places of the logo: above the pack number on a cover, at the top of the creation sheet.
  const logoAt = !logo ? -1 : role === 'cover' ? Math.max(0, face.blocks.findIndex((b) => b.type === 'packNumber')) : sheet.role === 'creation' && faceIndex === 0 ? 0 : -1;
  return (
    <article class={classes.join(' ')} data-face-id={face.id} data-size={template.size} data-frames={frames} data-boxes={boxes} style={lookVars(data)}>
      <div class="face-content">
        <div class="face-flow">
          {title && <h2 class="flap-title">{wordsOf(data)[title]}</h2>}
          <FaceContext.Provider value={{ sheet, faceIndex }}>
            {logoAt === 0 && <LogoView logo={logo!} />}
            {face.blocks.slice(0, hint).map((b, i) => (
              <Fragment key={b.id}>
                {i > 0 && i === logoAt && <LogoView logo={logo!} />}
                <BlockView block={b} />
              </Fragment>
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

function LogoView({ logo }: { logo: Logo }) {
  return <img class="logo" src={logo.image} alt="" style={{ '--logo-ratio': String(logo.width / logo.height) }} />;
}

/** Consigne generated from the replacement sheets of an expedition. */
function ReplacementNote({ lines }: { lines: ReplacementLine[] }) {
  const { data, pack } = useRender();
  const hub = pack.hubName;
  const words = wordsOf(data);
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
          {words.placeSheet} <b>{words.place} {l.number}</b> ({l.name}) par la nouvelle feuille de cette expédition.
        </p>
      ))}
      <p>
        L’ancienne feuille attend dans la pochette{hub ? ` de ${hub}` : ' du hub'}. Quand tu quittes {words.town} pour de bon, remets chaque feuille dans son pack.
      </p>
    </div>
  );
}
