/**
 * Example pack: day 1 of « Le chant sous Creuxval », entered with the
 * editor's components. It is the acceptance test of lot 1: rendered, it must
 * match docs/prototype/creuxval.html.
 */
import { createBlock, createSheet } from '../../model/pack';
import { bold, keyword as k, rich, testTag, text } from '../../model/richtext';
import type { Block, BlockParams, BlockType, Pack } from '../../model/types';
import { makeAsset, type Asset } from '../../editor/assets';
import entreeMine from './entree-mine.svg?raw';

const IMAGE = 'images/entree-mine.svg';

function block<T extends BlockType>(type: T, params: Partial<BlockParams[T]>, children?: Block[]): Block {
  const b = createBlock(type, params);
  if (children) b.children = children;
  return b;
}

const paragraph = (...parts: Parameters<typeof rich>) => block('paragraph', { text: rich(...parts) });

export function examplePack(): Pack {
  const sheet = createSheet('double', 'day', [1]);
  const [face1, face2, face3, face4] = sheet.faces;

  face1.blocks = [
    block('dayHeader', { day: 1, defeatSymbol: '●' }),
    block('pageTitle', { text: 'Le village muet' }),
    block('illustration', { image: IMAGE, alt: "L'entrée de la mine, barrée de planches" }),
    block('step', { title: "L'entrée barrée" }, [
      paragraph("Le contremaître Aubin garde l'entrée, clouée de planches. « Personne ne descend sans connaître les galeries. »"),
      paragraph(
        "Il tend l'oreille vers le puits. « Trente ans que j'entends ce chant. Avant, c'était un murmure, et les filons n'ont jamais été aussi riches. Depuis qu'il hurle, plus personne n'ose descendre. Ce qu'il y a en bas, je veux qu'il se taise. Je ne suis pas sûr de vouloir qu'il meure. »",
      ),
      block('choice', {
        prompt: [],
        options: [
          {
            label: '',
            text: rich(
              "Aide-le à décharger le bois d'étai : +1 fatigue et ",
              testTag('Force', 8),
              '. Si tu réussis, coche ',
              k("Ami d'Aubin"),
              ' et ',
              k('Carte de la mine'),
              '. Si tu échoues, perds 1 PV ; il te vend la carte pour 3 or.',
            ),
          },
          { label: '', text: rich('Achète-lui la carte : 3 or. Coche ', k('Carte de la mine'), '.') },
          { label: '', text: text('Descends sans carte. Tous les tests des jours 2 à 4 prennent ND +1.') },
        ],
        passOption: [],
      }),
    ]),
    block('turnHint', { text: text('Ouvre la double page une fois ton choix fait.') }),
  ];

  face2.blocks = [
    block('step', { title: 'Bertille' }, [
      paragraph(
        'Une jeune femme te tend un portrait au fusain. Son frère Joris est descendu chercher les disparus il y a quatre jours, avec la lanterne de leur père.',
      ),
      paragraph('Si tu acceptes de le retrouver, coche la quête ', k('La lanterne de Joris'), '. Son compte à rebours commence ce soir.'),
      paragraph(
        bold('Mais une promesse engage.'),
        " Aux jours 2, 3 et 4, chaque soir, tu choisis : avoir fouillé les galeries latérales (+2 fatigue, 1 case au compte à rebours) ou non (2 cases). Et si tu arrives trop tard, Creuxval s'en souviendra.",
      ),
      paragraph('Tu peux aussi refuser. Bertille range le portrait sans un mot.'),
    ]),
    block('step', { title: 'Le magasin de la veuve Ferrand' }, [
      paragraph('Elle compte ta monnaie sans lever les yeux. « Mon mari disait : tant que la montagne chante, Creuxval mange. »'),
      block('shop', {
        items: [
          { name: 'Ration', detail: '', price: '1 or' },
          { name: 'Torche', detail: '3 charges', price: '2 or' },
          { name: 'Bandage', detail: 'soigne 3 PV, à tout moment', price: '2 or' },
          { name: 'Corde', detail: '', price: '2 or' },
          { name: 'Poudre noire', detail: '', price: '4 or' },
        ],
      }),
    ]),
  ];

  face3.blocks = [
    block('step', { title: "L'auberge du Pic" }, [
      paragraph(
        "Au comptoir, un vieux mineur parle à son verre : « Ils veulent tous le faire taire. Les anciens, eux, le berçaient. Ils savaient ce qu'on perdrait. » Personne ne lui répond.",
      ),
      paragraph('Les mineurs boivent en silence. Paie 1 or pour une tournée et lance 1d6 pour la rumeur que tu entends :'),
      block('resultTable', {
        die: '1d6',
        rows: [
          { range: '1–2', text: rich('« Ce qui rôde en bas déteste la lumière. » Coche ', k('Rumeur : lumière'), '.') },
          { range: '3–4', text: rich('« Aubin a fermé la vanne de la pompe pour économiser. » Coche ', k('Rumeur : pompe'), '.') },
          { range: '5–6', text: rich('« Le chant vient des fresques du vieux sanctuaire. » Coche ', k('Rumeur : chant'), '.') },
        ],
        reroll: text('Tu peux payer une deuxième tournée. Si la rumeur est la même, relance.'),
      }),
    ]),
    block('turnHint', { text: text('Quand tu as fini tes achats et tes visites, retourne la feuille.') }),
  ];

  face4.blocks = [
    block('consequences', { title: 'Ce que tu ne savais pas' }, [
      block('list', {
        items: [
          rich('Si tu as ', k("Ami d'Aubin"), ', il te glisse sa vieille gourde au moment de partir : +1 ration.'),
          rich(
            "Si tu n'as pas ",
            k('Carte de la mine'),
            ' mais que tu as accepté la quête de Bertille, elle te rattrape avec un plan des galeries que Joris avait tracé à la craie. Coche ',
            k('Carte de la mine'),
            " : la pénalité ND +1 ne s'applique plus.",
          ),
          text(
            "Si tu as acheté de la poudre noire, toute l'auberge l'a su. Un vieux mineur te prend le bras : « Pas près des cristaux, petit. Ou alors juste dessous. » Note-le : ça comptera au jour 6.",
          ),
        ],
      }),
    ]),
    block('step', { title: 'Le seuil' }, [
      paragraph(
        "Au crépuscule, Aubin arrache deux planches. Coche l'étape ",
        k('Entrer dans la mine'),
        '. Tu dors au bord du puits, au chaud près des braises de la forge.',
      ),
    ]),
    block('endBanner', { title: 'Fin du jour 1', instruction: 'Coche ce que tu fais cette nuit' }),
    block('nightList', {
      questTitle: 'quête de Joris',
      rows: [
        { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
        { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
        { action: 'Torche', status: 'optional', effect: '−3 fatigue', quest: false },
        { action: '1 case', status: 'mandatory', effect: 'compte à rebours', quest: true },
      ],
    }),
  ];

  return {
    id: 'creuxval-day1',
    number: 1,
    title: 'Le chant sous Creuxval',
    synopsis: '',
    newRule: "l'Obscur",
    // §0 is on the creation sheet, not part of this example.
    firstStepNumber: 1,
    sheets: [sheet],
  };
}

export async function loadExample(): Promise<{ pack: Pack; assets: Map<string, Asset> }> {
  const svg = new Blob([entreeMine], { type: 'image/svg+xml' });
  return { pack: examplePack(), assets: new Map([[IMAGE, await makeAsset(svg, IMAGE)]]) };
}
