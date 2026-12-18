/**
 * Example pack: « Le chant sous Creuxval », in the editor's file format —
 * chemise, creation sheet, days 1 to 7 and quest flap (the character flap
 * is the game's).
 * It is the acceptance test: rendered, it must match docs/prototype/creuxval.html.
 * pack.json was converted once from the prototype, then is edited as a pack.
 */
import { parse } from '../../model/file';
import type { Pack } from '../../model/types';
import packJson from './pack.json?raw';
import entreeMine from './entree-mine.svg?raw';
import verChantre from './ver-chantre.svg?raw';
import couverture from './couverture.svg?raw';

/** Image path in the pack → SVG markup. */
export const IMAGES: Record<string, string> = {
  'images/entree-mine.svg': entreeMine,
  'images/ver-chantre.svg': verChantre,
  'images/couverture.svg': couverture,
};

export function examplePack(): Pack {
  return parse(packJson).pack;
}
