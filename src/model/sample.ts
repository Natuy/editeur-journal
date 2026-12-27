/**
 * Page témoin: what the « Univers » panel shows to see its settings at
 * work, even in an empty pack. Real components on real sheets, which belong
 * to no pack: never saved, printed nor checked.
 */
import { createBlock, createPack, createSheet } from './pack';
import { adaptToPlayer, playerElement, testable } from './player';
import { rich, testTag, text } from './richtext';
import type { Block, Pack, PlayerElement, Sheet, Universe } from './types';

export interface Sample {
  pack: Pack;
  page: Sheet;
  cover: Sheet;
}

const LOCATION = 'sample-location';

export function samplePage(universe: Universe, elements: PlayerElement[]): Sample {
  const present = elements.filter((e) => !e.absent);
  const player = testable({ player: present }).length ? present : [...present, playerElement('boxes', 'Bonus', { id: 'game:sample', start: 1, test: true })];
  const base = createPack();
  // Three days, for the technical sheet of the cover; its first face is the one shown.
  const page = createSheet('double', 'day', [1, 2, 3]);
  const pack: Pack = {
    ...base,
    title: 'Titre du pack',
    synopsis: 'Quelques lignes pour donner envie de partir.',
    sheets: [page],
    data: {
      ...base.data,
      universe,
      player,
      locations: [{ id: LOCATION, number: 4, name: 'Un lieu', defeatSymbol: '◆', lockKind: '', lockDay: 1, lockEvent: '' }],
    },
  };
  page.faces[0].blocks = adaptToPlayer(
    [
      createBlock('dayHeader', { day: 1, defeatSymbol: '◆' }),
      {
        ...createBlock('step', { title: 'Une étape' }),
        children: [
          createBlock('paragraph', { text: rich('La porte résiste. ', testTag('Force', 8), '. Réussite : elle cède.') }),
          createBlock('enemy', {
            name: 'Un ennemi',
            hp: 6,
            attack: text('2d6 + Force ≥ 7 inflige 2 dégâts.'),
            intents: [
              { range: '1–3', text: text('Il hésite et ne fait rien.') },
              { range: '4–6', text: text('Il frappe de toutes ses forces.') },
            ],
          }),
        ],
      } as Block,
      createBlock('choice', { options: [{ label: '', text: text('Forcer la porte.') }, { label: '', text: text('Faire demi-tour.') }] }),
      createBlock('locationHeader', { location: LOCATION }),
    ],
    pack.data,
  );
  return { pack, page, cover: pack.folder };
}
