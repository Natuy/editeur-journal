/**
 * Example expedition of the campaign: « La crypte des Varlet » (expedition 2
 * of Salicorne), reproduced from docs/prototype/campagne.html with its
 * return sheet (lot 9).
 */
import { crossKey } from '../../model/campaign';
import { faceTarget, packTarget } from '../../model/hub';
import { createBlock, createFolder, createPack, createSheet } from '../../model/pack';
import { testTag } from '../../model/richtext';
import type { Block, Effect, NightRow, Pack, RichText, Sheet } from '../../model/types';
import { LODGING } from './salicorne';
import {
  bold,
  consequences,
  dayHeader,
  endBanner,
  enemy,
  gives,
  gold,
  hint,
  hp,
  hubLm,
  hubEcho,
  hubRequires,
  hubState,
  list,
  lm,
  nightList,
  onTest,
  para,
  requires,
  rich,
  intent,
  SALICORNE,
  state,
  step,
  text,
} from './writing';

export const VARLET = { id: 'varlet', title: 'La crypte des Varlet' } as const;
export const VARLET_COVER = 'images/varlet-couverture.svg';
const COVER_ALT = 'Une chapelle basse sur un îlot de sel, des niches avec des corps blanchis, une seule lanterne';

const L = { pacte: 'va-pacte', bastien: 'va-bastien' } as const;
const EVEIL = 'va-eveil';
const OBSCUR = 'va-obscur';
const SALE = 'va-sale';

const TORCH: NightRow[] = [{ action: 'Torche', status: 'optional', effect: '−3 fatigue', quest: false }];
const NIGHT = 'Coche ce que tu fais cette nuit';
const SALE_INTENTS = () => [intent('1–2', text('Il reste figé.')), intent('3–4', text('Griffe : tu perds 2 PV.'), 2), intent('5–6', text('Souffle de sel : +2 fatigue.'))];
const fight = (threshold: number) => ({ stat: 'Force', threshold, damage: 2, variant: null, preparation: null });
const echo = (id: string, outcome: string): Effect => ({ verb: 'gives', target: { kind: 'echo', id, outcome }, quantity: '', certainty: 'possible' });
const eveil = (quantity: string) => gives(EVEIL, 'track', quantity);

function day1(): Sheet {
  const sheet = createSheet('single', 'day', [1]);
  sheet.faces[0].blocks = [
    dayHeader(1, "L'île aux Salants", '', '◐'),
    createBlock('pageTitle', { text: 'La marée basse' }),
    step('Deux chemins', [
      para("La crypte des Varlet s'ouvre sous une chapelle, sur un îlot qu'on ne rejoint qu'à marée basse."),
      list(
        rich(
          bold("Par les vasières à l'aube"),
          ' : +1 fatigue, ',
          testTag('Agilité', 7),
          ' pour traverser avant que la mer ne remonte. Échec : tu nages les derniers mètres, perds 2 PV et ta torche est trempée (remets ses charges à 0).',
        ),
        rich(bold('Par le boyau des salines'), ' (', hubLm('Passage des Vasières', 'sa-passage'), ') ', { type: 'env', ref: OBSCUR }, ' : aucun test. Tu arrives directement sous la chapelle, derrière la première porte.'),
      ),
    ], [gives('game:fatigue', 'resource', '1'), onTest(hp('2'), 'testFailure', 'Agilité', 7), hubRequires('sa-passage')]),
    hint('Retourne la page ce soir.'),
  ];
  sheet.faces[1].blocks = [
    consequences('Le soir', [
      para(
        "Des traces de bottes fines dans le sel : Bastien est passé par là. La porte de la crypte porte les armes des Varlet, une lanterne et une salière. Si tu as ",
        hubLm('Promesse à Ysolde', 'sa-promesse'),
        ", elle t'a confié la clé : tu ouvres. Sinon, et si tu n'es pas passé par le boyau, force-la : +2 fatigue et ",
        testTag('Force', 8),
        ', ou perds 2 PV.',
      ),
    ], [hubRequires('sa-promesse'), hubRequires('sa-passage'), onTest(hp('2'), 'testFailure', 'Force', 8)]),
    step('La chapelle', [para('Tu dors dans la chapelle, sous la dernière lanterne.')]),
    endBanner('Fin du jour 1', NIGHT),
    nightList(TORCH),
  ];
  return sheet;
}

function days23(): Sheet {
  const sheet = createSheet('double', 'day', [2, 3]);
  sheet.faces[0].blocks = [
    dayHeader(2, '', OBSCUR, '◐'),
    createBlock('pageTitle', { text: 'Les galeries salines' }),
    step('La galerie des ancêtres', [
      para("Des niches creusées dans le sel, et dans chacune un corps blanchi, les mains croisées sur une salière. L'un d'eux tourne la tête vers toi."),
    ]),
    enemy({ name: '', enemy: SALE, combat: fight(7) }),
    endBanner('Fin du jour 2', NIGHT),
    nightList(TORCH),
  ];
  sheet.faces[1].blocks = [
    dayHeader(3, '', OBSCUR, '◐'),
    consequences('Hier', [
      para(
        "Si tu as brûlé le Salé, l'odeur de sel grillé flotte encore dans la galerie, et quelque chose, plus bas, l'a sentie. Si tu as ",
        hubLm('Rumeur : les Salés', 'sa-rumeur-sales'),
        ", tu sais qu'ils craignent la prière autant que le sel : chaque poignée de sel béni leur fait perdre 4 PV au lieu de 3.",
      ),
    ], [hubRequires('sa-rumeur-sales')]),
    step('Le scriptorium', [
      para(
        'Des registres couverts de sel. ',
        testTag('Esprit', 8),
        '. Réussite : coche ',
        lm('Pacte du sel', L.pacte),
        ". Tu apprends qu'Aymar, le fondateur de la famille, a fait de ses morts les gardiens des salines, en échange du monopole du sel. Depuis que la Guilde l'a repris, Bastien veut réveiller Aymar pour rendre leur pouvoir aux Varlet.",
      ),
    ], [onTest(gives(L.pacte), 'testSuccess', 'Esprit', 8)]),
  ];
  sheet.faces[2].blocks = [
    step('Le plancher pourri', [para('Plus bas, un plancher de planches rongées par la saumure. ', testTag('Agilité', 8), ' (Sens de la roche : +2, corde : +2). Échec : chute, perds 3 PV.')], [
      onTest(hp('3'), 'testFailure', 'Agilité', 8),
    ]),
    endBanner('Fin du jour 3', NIGHT),
    nightList(TORCH),
    hint('Retourne la feuille au réveil.'),
  ];
  sheet.faces[3].blocks = [
    consequences('Au réveil du jour 4', [
      para(
        "Si au moins 2 cases d'Éveil sont cochées, les lanternes des Vasières se sont encore éteintes cette nuit : coche « Lanternes : éteintes » au dos de la chemise de Salicorne. Si aucune n'est cochée, le silence de la crypte est total. Tu entends Bastien chanter, quelque part devant toi.",
      ),
    ], [hubState('gives', 'sa-lanternes', 'éteintes')]),
  ];
  return sheet;
}

function day4(): Sheet {
  const sheet = createSheet('single', 'day', [4]);
  sheet.faces[0].blocks = [
    dayHeader(4, '', OBSCUR, '◐'),
    createBlock('pageTitle', { text: 'Le bassin de saumure' }),
    step('Bastien', [
      para("Bastien se tient au bord d'un bassin d'eau salée, un registre ouvert, et récite le nom d'Aymar. Il ne s'arrête pas quand tu entres."),
      list(
        rich(
          bold('Le convaincre'),
          ' : ',
          testTag('Esprit', 9),
          ', +2 avec ',
          lm('Pacte du sel', L.pacte),
          ', +2 avec ',
          hubLm('Promesse à Ysolde', 'sa-promesse'),
          ', car tu lui rapportes les mots de sa mère. Réussite : il se tait et te suit. Coche ',
          lm('Bastien à tes côtés', L.bastien),
          '.',
        ),
        rich(bold("L'arracher au bassin"), " : combat contre deux Salés qui se dressent pour le protéger. Victoire : Bastien s'enfuit vers la tombe. Coche 1 case d'Éveil."),
      ),
    ], [requires(L.pacte), hubRequires('sa-promesse'), onTest(gives(L.bastien), 'testSuccess', 'Esprit', 9), { ...eveil('1'), condition: { kind: 'combatWin', enemy: 'Deux Salés' } }]),
    enemy({
      name: 'Deux Salés',
      hp: 6,
      count: 2,
      groupNote: "Seulement si tu ne l'as pas convaincu. Une intention par Salé debout.",
      attack: text('2d6 + Force ≥ 7 inflige 2 dégâts à un Salé (+2 à la torche, coche 1 Éveil). Chaque Salé a 6 PV.'),
      intentDie: '1d6',
      intentNote: 'à lancer après ton action',
      intents: SALE_INTENTS(),
      combat: fight(7),
    }),
  ];
  sheet.faces[1].blocks = [
    consequences('Au réveil du jour 5', [
      para("La tombe d'Aymar s'est fendue. Selon les cases d'Éveil cochées :"),
      createBlock('tierTable', {
        value: EVEIL,
        label: 'Éveil',
        header: 'Aymar au combat',
        tiers: [
          { range: '0 à 1', effect: text("À moitié endormi : 14 PV (coche d'office 8 cases de sa jauge)") },
          { range: '2', effect: text("Éveillé : 18 PV (coche d'office 4 cases)") },
          { range: '3', effect: text('Furieux : 22 PV, il commence en Rage') },
        ],
      }),
    ]),
    endBanner('Fin du jour 4', NIGHT),
    nightList(TORCH),
  ];
  return sheet;
}

const side = (label: string, boxes: number): Block => createBlock('track', { track: '', label, boxes, countdown: false });

function day5(): Sheet {
  const sheet = createSheet('single', 'day', [5]);
  sheet.faces[0].blocks = [
    dayHeader(5, '', OBSCUR, '■'),
    createBlock('pageTitle', { text: 'Le Premier Salant' }),
    step('Aymar se lève', [
      para("Aymar Varlet se lève de sa tombe, haut comme deux hommes, la peau craquelée de sel, les yeux tournés vers la moindre lumière. Trois façons d'en finir :"),
      list(
        rich(bold('Le détruire'), ' : réduis ses PV à 0. La crypte sera purifiée.'),
        rich(
          bold('Le sceller'),
          " : à la place d'une attaque, jette 1 poignée de sel béni et fais un ",
          testTag('Esprit', 9),
          '. Deux réussites et il se recouche : la crypte sera scellée. Il faut donc au moins 2 poignées.',
        ),
        rich('Avec ', lm('Bastien à tes côtés', L.bastien), ", il récite le registre à l'envers : +1 à tous tes tests d'Esprit pendant le combat."),
      ),
    ], [
      { verb: 'consumes', target: { kind: 'resource', id: 'sa-sel-beni', pack: SALICORNE.id }, quantity: '2', certainty: 'possible' },
      requires(L.bastien),
      onTest(echo('va-crypte', 'scellée'), 'testSuccess', 'Esprit', 9),
    ]),
    enemy(
      {
        name: 'Aymar, le Premier Salant',
        hp: 22,
        attack: text('2d6 + Force ≥ 8 inflige 2 dégâts (+2 à la torche, mais sa prochaine attaque inflige +1).'),
        intentDie: '1d6',
        intentNote: 'à lancer après ton action',
        intents: [
          intent('1', text('Cri du sel : tu perds 1 PV et prends +1 fatigue.'), 1),
          intent('2–3', text('Poigne : tu perds 3 PV.'), 3),
          intent('4–5', text('Vague de saumure : tu perds 2 PV, ta prochaine attaque prend −1.'), 2, -1),
          intent('6', text('Il relève un Salé (4 PV) qui combat à ses côtés.')),
          state('Rage', text('À la moitié de ses PV ou moins, chacune de ses attaques inflige +1.'), 11, 1),
        ],
        combat: { ...fight(8), approximate: true },
      },
      [side('Sceau', 2), side('Salé relevé', 4)],
    ),
  ];
  sheet.faces[1].blocks = [
    consequences('Après le combat', [
      para(
        'Si tu ',
        bold("l'as détruit"),
        ', il s\'effondre en un tas de sel gris, et tous les Salés de la crypte avec lui. Coche « La crypte : purifiée ». Si tu ',
        bold("l'as scellé"),
        ', il se recouche en grondant et la tombe se referme sous le sel béni. Coche « La crypte : scellée ».',
      ),
      para('Si Bastien était à tes côtés, coche « Bastien : sauvé ». Sinon, tu le retrouves recroquevillé au pied de la tombe : ', testTag('Esprit', 8), ' pour le ramener à lui. Échec : « Bastien : perdu », il reste avec ses ancêtres.'),
    ], [onTest(echo('va-bastien', 'perdu'), 'testFailure', 'Esprit', 8)]),
    endBanner("Fin de l'expédition", 'Ouvre la face 3 de la chemise.'),
  ];
  return sheet;
}

const loc = (id: string) => crossKey(SALICORNE.id, id);
const change = (id: string, label: string, value: RichText) => ({ location: id ? loc(id) : '', label, condition: '', text: value });

function returnSheet(): Sheet {
  const sheet: Sheet = { ...createSheet('double', 'return'), name: 'Retour à Salicorne' };
  sheet.faces[0].blocks = [
    dayHeader(2, '', '', '■'),
    createBlock('pageTitle', { text: 'Le ponton' }),
    step("L'arrivée", [
      para("Si Bastien est sauvé, Ysolde descend elle-même jusqu'au ponton. Sinon, la maison Varlet tend ses fenêtres de noir."),
      para('Au dos de la chemise de Salicorne, coche « Crypte des Varlet » selon ton écho, et « Lanternes : rallumées » si la crypte est scellée ou purifiée.'),
    ], [
      hubState('gives', 'sa-crypte', 'scellée'),
      hubState('gives', 'sa-crypte', 'purifiée'),
      hubState('gives', 'sa-crypte', 'ouverte'),
      hubState('gives', 'sa-lanternes', 'rallumées'),
      // Read on the next faces: the priory and the market that changed.
      hubState('requires', 'sa-lanternes', 'rallumées'),
      hubState('requires', 'sa-crypte', 'ouverte'),
      hubEcho('sa-quartier', 'ami'),
    ]),
    hint('Tu as 2 jours en ville, 2 visites par jour. Ouvre la double page.'),
  ];
  sheet.faces[1].blocks = [
    createBlock('locationChange', {
      title: 'Les lieux qui ont changé',
      note: 'Lis ces encarts au lieu du verso habituel du lieu.',
      entries: [
        change('sa-l7', 'Maison Varlet', text("la récompense t'attend. Si la crypte est scellée et Bastien sauvé, Ysolde te jure une dette : écris « Dette des Varlet » dans tes notes.")),
        change('sa-l4', 'Prieuré des Lanternes', text('si les lanternes sont rallumées, Mère Aubeline soigne gratuitement pendant ces 2 jours. Si la crypte est ouverte, les soins coûtent 2 or pour 2 PV.')),
        change('sa-l6', 'Vasières', text('si la crypte est purifiée, les familles du quartier bas récupèrent les salines abandonnées des Varlet. Coche « Le quartier bas : ami » aux échos de Salicorne.')),
        change('sa-l2', 'Marché', text('le sel béni tombe à 2 or si la crypte est purifiée ou scellée ; il monte à 5 or si elle est ouverte.')),
        change('', 'Guilde des Sauniers', text('(au port) : si la crypte est purifiée, la Guilde rachète les droits des Varlet et te remercie de 5 or.')),
      ],
    }),
  ];
  sheet.faces[2].blocks = [
    createBlock('sectionTitle', { text: 'La première nuit' }),
    para("Si la crypte est ouverte, des Salés errent dans les Vasières. Combat contre un Salé (6 PV, même carte qu'au jour 2), ou dors au Prieuré pour l'éviter."),
    enemy({ name: 'Salé errant', enemy: SALE, compact: true, combat: fight(7) }),
    endBanner('Nuit du retour, jour 1', NIGHT),
    nightList(LODGING, 'Où dors-tu ?'),
    endBanner('Nuit du retour, jour 2', NIGHT),
    nightList(LODGING, 'Où dors-tu ?'),
  ];
  sheet.faces[3].blocks = [
    step('Le tableau du Guet', [
      para('Les expéditions encore ouvertes :'),
      list(
        rich(
          bold('Les otages du Gué-Noir'),
          " (Expédition 1), si tu ne l'as pas faite. Pendant ton absence, la rançon n'a pas été payée : avant de commencer, coche 2 cases du compte à rebours de la Pie. Ses ennemis ont +2 PV.",
        ),
        rich(bold('Plus loin'), " : si les deux expéditions sont faites, une caravane de la Guilde part vers le nord. C'est le prochain hub de la campagne."),
      ),
      createBlock('faceLink', { target: packTarget('gue-noir'), label: 'Partir pour le Gué-Noir' }),
    ], [hubState('requires', 'sa-otages', 'retenus')]),
  ];
  return sheet;
}

export function varletPack(): Pack {
  const pack = createPack('expedition');
  pack.id = VARLET.id;
  pack.number = 2;
  pack.title = VARLET.title;
  pack.shortTitle = 'Varlet';
  pack.synopsis = 'Les Varlet ne mettent pas leurs morts en terre. Ils les salent, et ils les gardent.';
  pack.newRule = 'les Salés';
  pack.freeOrder = 'si tu as déjà fini une expédition depuis Salicorne, chaque ennemi a +2 PV.';
  pack.links = { hub: { pack: SALICORNE.id, title: SALICORNE.title, shortTitle: SALICORNE.shortTitle } };
  pack.firstStepNumber = 1;
  pack.nightRows = [
    { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
    { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
  ];

  pack.data.environments = [{ id: OBSCUR, name: 'Obscur', icon: '◐', rule: 'Sans lumière, −2 à tous les tests.' }];
  pack.data.defeats = [
    {
      id: 'va-def-crypte',
      symbol: '◐',
      title: 'Dans la crypte (jours 1 à 4)',
      text: [text("Fulbert, le vieux saunier, te traîne jusqu'à la chapelle. Perds la moitié de ton or et coche 1 case d'Éveil de l'aïeul."), text('Reprends le lendemain avec la moitié de tes PV max.')],
    },
    {
      id: 'va-def-aieul',
      symbol: '■',
      title: "Face à l'aïeul (jour 5)",
      text: [
        text("Tu te réveilles dehors, à marée basse. Derrière toi, la crypte est ouverte et Bastien n'est pas ressorti."),
        text('Coche les échos « Bastien : perdu » et « La crypte : ouverte », puis passe au retour.'),
      ],
    },
  ];
  pack.data.landmarks = [
    { id: L.pacte, name: 'Pacte du sel', reminder: '+2 pour convaincre Bastien.', removable: false },
    { id: L.bastien, name: 'Bastien à tes côtés', reminder: "+1 aux tests d'Esprit contre Aymar.", removable: false },
  ];
  pack.data.tracks = [{ id: EVEIL, name: "Éveil de l'aïeul", boxes: 3, countdown: true }];
  pack.data.echoes = [
    { id: 'va-bastien', subject: 'Bastien', outcomes: ['sauvé', 'perdu'] },
    { id: 'va-crypte', subject: 'La crypte', outcomes: ['scellée', 'purifiée', 'ouverte'] },
  ];
  pack.data.enemies = [
    {
      id: SALE,
      name: 'Salé',
      hp: 6,
      preparation: [],
      attack: text('2d6 + Force ≥ 7 inflige 2 dégâts (+2 à la torche, coche 1 Éveil).'),
      intentDie: '1d6',
      intentNote: 'à lancer après ton action',
      intents: SALE_INTENTS(),
    },
  ];

  const back = returnSheet();
  pack.sheets = [day1(), days23(), day4(), day5(), back];

  const folder = createFolder('expedition');
  folder.faces[0].blocks = [
    createBlock('faceNote', { text: 'Face 1 · couverture' }),
    createBlock('packNumber'),
    createBlock('pageTitle', { text: pack.title }),
    createBlock('illustration', { image: VARLET_COVER, alt: COVER_ALT }),
    createBlock('synopsis'),
    createBlock('techSheet'),
  ];
  folder.faces[1].blocks = [
    createBlock('faceNote', { text: 'Face 2 · revers de la couverture' }),
    createBlock('pageTitle', { text: 'Si tu tombes' }),
    ...pack.data.defeats.map((d) => createBlock('defeatBox', { defeat: d.id })),
    createBlock('rulesBox', {
      rules: [
        { term: text(''), text: rich({ type: 'env', ref: OBSCUR }, ' dans toute la crypte, comme à Creuxval.') },
        {
          term: text('Les Salés'),
          text: text(
            'contre eux, une attaque à la torche barre 1 charge et inflige +2 dégâts. Une poignée de sel béni jetée à la place d\'une attaque leur fait perdre 3 PV, et ils passent leur prochaine intention.',
          ),
        },
        {
          term: text("L'Éveil de l'aïeul"),
          text: text('3 cases. Chaque charge de torche brûlée en combat dans la crypte en coche 1. Plus il est éveillé, plus le combat final est dur.'),
        },
      ],
    }),
  ];
  folder.faces[2].blocks = [
    createBlock('faceNote', { text: "Face 3 · visible une fois l'expédition finie" }),
    createBlock('pageTitle', { text: 'Le sel et le sang' }),
    step('Épilogue', [
      list(
        text('Si la crypte est scellée, les Varlet gardent leurs morts, et leur rang.'),
        text("Si elle est purifiée, les salines des Varlet n'ont plus de gardiens : quelqu'un les prendra."),
        text('Si elle est ouverte, les lanternes du quartier bas ne suffiront plus.'),
      ),
    ]),
    step('Récompenses', [
      list(
        text("Ysolde paie 15 or si Bastien est sauvé, 8 or sinon, moins l'avance déjà versée."),
        text("+1 à la caractéristique de ton choix si l'aïeul est détruit ou rendormi."),
        text('Coche tes échos au dos de cette chemise, puis ouvre la feuille Retour à Salicorne.'),
      ),
    ], [gives('va-bastien', 'echo'), gives('va-crypte', 'echo'), gold('gives', '8 à 15')]),
    createBlock('faceLink', { target: faceTarget(back.id, 0), label: 'Ouvrir le retour à Salicorne' }),
  ];
  folder.faces[3].blocks = [
    createBlock('faceNote', { text: 'Face 4 · dos' }),
    createBlock('pageTitle', { text: pack.title }),
    createBlock('sectionTitle', { text: 'Échos' }),
    createBlock('faceNote', { text: '« Si tu as Bastien : sauvé (La crypte des Varlet)… »' }),
    ...pack.data.echoes.map((e) => createBlock('echoLine', { echo: e.id, state: '' })),
    createBlock('sectionTitle', { text: 'Journal' }),
    createBlock('freeText', { placeholder: "Ce qui s'est passé sous l'île…", lines: 3 }),
    createBlock('pocket', {
      sheetName: 'Feuille de quêtes · Varlet',
      sheetText: "Éveil de l'aïeul et repères.",
      title: 'Pochette',
      text: 'Pendant la partie, la feuille de quêtes vit dans le rabat droit. Une fois le pack fini, glisse-la ici.',
    }),
  ];
  pack.folder = folder;

  pack.questFlap.faces[0].blocks = [
    createBlock('faceNote', { text: 'Feuille de quêtes des Varlet.' }),
    createBlock('counter', { resource: '', label: "Jour de l'expédition", start: null, max: null }),
    createBlock('sectionTitle', { text: "Éveil de l'aïeul" }),
    createBlock('track', { track: EVEIL, label: ' ', boxes: 3, countdown: true }),
    createBlock('faceNote', { text: '1 case par charge de torche brûlée en combat.' }),
    createBlock('sectionTitle', { text: 'Repères du pack' }),
    ...pack.data.landmarks.map((l) => createBlock('checkbox', { ref: { kind: 'landmark', id: l.id }, label: '', reminder: '' })),
    createBlock('sectionTitle', { text: 'Sel béni' }),
    createBlock('counter', { resource: crossKey(SALICORNE.id, 'sa-sel-beni'), label: 'Poignées (de Salicorne)', start: null, max: null }),
    createBlock('faceNote', { text: 'Contre un Salé : −3 PV. Contre Aymar : sert à le sceller.' }),
  ];
  return pack;
}
