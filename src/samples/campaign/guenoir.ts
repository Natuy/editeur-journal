/**
 * Example expedition of the campaign: « Les otages du Gué-Noir »
 * (expedition 1 of Salicorne), reproduced from docs/prototype/campagne.html
 * with its return sheet (lot 9).
 */
import { crossKey } from '../../model/campaign';
import { faceTarget, packTarget } from '../../model/hub';
import { createBlock, createFolder, createPack, createSheet } from '../../model/pack';
import { testTag } from '../../model/richtext';
import type { NightRow, Pack, Sheet } from '../../model/types';
import { CREUXVAL, LODGING } from './salicorne';
import {
  bold,
  consequences,
  creuxval,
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
  step,
  text,
} from './writing';

export const GUE_NOIR = { id: 'gue-noir', title: 'Les otages du Gué-Noir' } as const;
export const GUE_NOIR_COVER = 'images/guenoir-couverture.svg';
const COVER_ALT = 'Un camp de huttes sur pilotis dans la brume, une plume noire plantée dans un poteau';

const L = {
  feux: 'gn-vu-par-les-feux',
  releve: 'gn-releve',
  passe: 'gn-mot-de-passe',
  roseaux: 'gn-roseaux',
  alerte: 'gn-camp-alerte',
  invitation: 'gn-invitation',
  pieges: 'gn-pieges',
} as const;
const T = { sauves: 'gn-sauves', perdus: 'gn-perdus', pie: 'gn-compte-pie' } as const;
const BRUME = 'gn-brume';

/** Night rows of the expedition, after the common ones (Journée, Ration). */
const COUNTDOWN: NightRow = { action: 'Compte à rebours de la Pie', status: 'mandatory', effect: '1 case', quest: false };
const FIRST_NIGHT: NightRow[] = [{ action: 'Torche', status: 'optional', effect: '−3 fatigue', quest: false }, COUNTDOWN];
const CAMP_NIGHT: NightRow[] = [{ action: 'Feu de camp', status: 'optional', effect: '−3 fatigue, coche Camp alerté', quest: false }, COUNTDOWN];
const NO_FIRE = 'Pas de feu près du camp';

function day1(): Sheet {
  const sheet = createSheet('double', 'day', [1]);
  sheet.faces[0].blocks = [
    dayHeader(1, 'La traversée', '', '◌'),
    createBlock('pageTitle', { text: 'Le départ du port' }),
    step('Deux chemins', [
      para('Au port, deux façons de rejoindre le Gué-Noir :'),
      list(
        rich(bold("La barque d'Ombline"), ' : 3 or, gratuit avec ', hubLm('Contact au port', 'sa-contact-port'), '. Elle connaît les chenaux : +2 à tous les tests d\'orientation de l\'expédition.'),
        rich(bold('À pied par les digues'), ' : +2 fatigue et ', testTag('Agilité', 8), ". Échec : tu glisses dans la vase, perds 2 PV. Coche 1 case du compte à rebours, c'est plus long."),
      ),
    ], [gold('consumes', '3'), hubRequires('sa-contact-port'), onTest(hp('2'), 'testFailure', 'Agilité', 8), onTest(gives(T.pie, 'track', '1'), 'testFailure', 'Agilité', 8)]),
    hint('Ouvre la double page.'),
  ];
  sheet.faces[1].blocks = [
    dayHeader(1, '', BRUME, ''),
    step('La Brume tombe', [para("À mi-chemin, la Brume tombe d'un coup. ", testTag('Esprit', 8), ' pour garder le cap. Échec : +2 fatigue, tu tournes en rond pendant des heures.')], [
      onTest(gives('game:fatigue', 'resource', '2'), 'testFailure', 'Esprit', 8),
    ]),
  ];
  sheet.faces[2].blocks = [
    step('Des lueurs', [
      para('Des lueurs dansent à gauche, entre les roseaux. On dirait des lanternes.'),
      list(
        rich(bold('Les suivre'), ' : ', testTag('Agilité', 8), " pour ne pas t'enliser. Réussite : au bout, un sac de sel abandonné et 3 or. Échec : perds 3 PV."),
        rich(bold('Les ignorer'), " et éteindre ta torche : rien ne se passe. Pour l'instant."),
      ),
    ], [onTest(gold('gives', '3'), 'testSuccess', 'Agilité', 8), onTest(hp('3'), 'testFailure', 'Agilité', 8)]),
    hint('Retourne la feuille ce soir.'),
  ];
  sheet.faces[3].blocks = [
    consequences('Au soir', [
      para(
        "Si tu as suivi les lueurs, ce n'étaient pas des lanternes. Une forme pâle t'a regardé repartir. Coche ",
        lm('Vu par les feux', L.feux),
        '. Si tu les as ignorées et que tu as ',
        hubLm('Bénédiction d’Aubeline', 'sa-benediction'),
        ', tu comprends ce que Mère Aubeline voulait dire : la lumière attire ce qui vit dans le marais.',
      ),
    ], [gives(L.feux), hubRequires('sa-benediction')]),
    step('Le bivouac', [para('Tu bivouaques sur une butte sèche. Au loin, une fumée : le camp.')]),
    endBanner('Fin du jour 1', 'Feu autorisé cette nuit'),
    nightList(FIRST_NIGHT),
  ];
  return sheet;
}

function days23(): Sheet {
  const sheet = createSheet('double', 'day', [2, 3]);
  sheet.faces[0].blocks = [
    dayHeader(2, "L'approche", '', '◌'),
    createBlock('pageTitle', { text: 'Le Gué-Noir' }),
    step('Reconnaître le camp', [
      para("Six huttes sur pilotis autour d'une cage, reliées par des passerelles. Choisis ", bold('une'), ' façon de reconnaître le camp :'),
      list(
        rich(bold('Observer'), ' depuis les roseaux : ', testTag('Esprit', 8), '. Réussite : coche ', lm('Relève de la garde', L.releve), '.'),
        rich(bold('Capturer une sentinelle'), ' : combat. Victoire : coche ', lm('Mot de passe', L.passe), '.'),
        rich(bold('Contourner par les roseaux'), ' : +2 fatigue, coche ', lm('Chemin des roseaux', L.roseaux), '.'),
      ),
    ], [onTest(gives(L.releve), 'testSuccess', 'Esprit', 8), { ...gives(L.passe), condition: { kind: 'combatWin', enemy: 'Sentinelle' } }, gives(L.roseaux)]),
    enemy({
      name: 'Sentinelle',
      hp: 5,
      attack: text('2d6 + Force ≥ 7 inflige 2 dégâts.'),
      intentDie: '1d6',
      intentNote: 'à lancer après ton action',
      intents: [
        intent('1–2', rich('Elle crie. Au deuxième cri, coche ', lm('Camp alerté', L.alerte), '.')),
        intent('3–4', text('Coup de gourdin : tu perds 2 PV.'), 2),
        intent('5–6', text('Elle recule et ne fait rien.')),
      ],
      combat: { stat: 'Force', threshold: 7, damage: 2, variant: null, preparation: null },
    }),
    endBanner('Fin du jour 2', NO_FIRE),
    nightList(CAMP_NIGHT),
  ];
  sheet.faces[1].blocks = [
    dayHeader(3, '', '', '◌'),
    consequences('Hier', [
      para(
        'Si tu as capturé la sentinelle, ses camarades la cherchent : lance 1d6, sur 1–2 coche ',
        lm('Camp alerté', L.alerte),
        '. Si tu as ',
        hubLm('Message de la Pie', 'sa-message-pie'),
        ", un bandit maigre, Gaspard, t'attend au bord de l'eau, mains ouvertes : « Elle veut te parler. Demain, si tu viens seul. » Coche ",
        lm('Invitation', L.invitation),
        '.',
      ),
    ], [gives(L.alerte), hubRequires('sa-message-pie'), gives(L.invitation)]),
  ];
  sheet.faces[2].blocks = [
    step('Une journée pour te préparer', [
      para('Choisis ', bold('une'), ' action :'),
      list(
        rich(bold('Poser des pièges'), ' sur les passerelles (il faut une corde) : coche ', lm('Pièges posés', L.pieges), '.'),
        rich(bold('Te reposer'), ' dans les roseaux : −3 fatigue, +2 PV.'),
        rich(bold("Libérer l'otage isolé"), ", gardé dans une barque à l'écart : ", testTag('Agilité', 9), ' (Chemin des roseaux : +2). Réussite : coche 1 otage « sauvé ». Échec : coche ', lm('Camp alerté', L.alerte), '.'),
      ),
    ], [gives(L.pieges), requires(L.roseaux), onTest(gives(T.sauves, 'track', '1'), 'testSuccess', 'Agilité', 9), onTest(gives(L.alerte), 'testFailure', 'Agilité', 9)]),
    endBanner('Fin du jour 3', NO_FIRE),
    nightList(CAMP_NIGHT),
    hint('Retourne la feuille au réveil.'),
  ];
  sheet.faces[3].blocks = [
    consequences('Au réveil du jour 4', [
      para(
        'Si tu as ',
        lm('Camp alerté', L.alerte),
        ", la garde est doublée : +1 au ND de tous les tests du jour 4, et l'assaut compte un bandit de plus. Si tu as ",
        lm('Pièges posés', L.pieges),
        ", un bandit est tombé dans la vase pendant la nuit : le premier groupe d'ennemis commence avec 3 PV de moins.",
      ),
    ], [requires(L.alerte), requires(L.pieges)]),
  ];
  return sheet;
}

function day4(): Sheet {
  const sheet = createSheet('single', 'day', [4]);
  sheet.faces[0].blocks = [
    dayHeader(4, 'Le camp', '', '✕'),
    createBlock('pageTitle', { text: "L'assaut" }),
    step('Choisis ton approche', [
      list(
        rich(
          bold('La discrétion'),
          ' : ',
          testTag('Agilité', 9),
          " (Relève de la garde : −2 au ND, Chemin des roseaux : +2). Chaque échec barre 1 otage ; tu peux recommencer jusqu'à deux fois. Réussite : ouvre la cage, coche tous les otages restants « sauvés ».",
        ),
        rich(bold('La force'), ' : combat contre les bandits. Avec ', hubLm('Estime du Guet', 'sa-estime-guet'), ', deux gardes t\'accompagnent : chaque bandit commence avec 3 PV de moins. Victoire : ouvre la cage.'),
        rich(bold('Le mot de passe'), ' (', lm('Mot de passe', L.passe), ") : tu entres comme un des leurs. Aucun test, mais la Pie t'attend dans sa hutte."),
        rich(bold("L'invitation"), ' (', lm('Invitation', L.invitation), ") : Gaspard te mène à la Pie. Pas de combat aujourd'hui."),
      ),
    ], [
      requires(L.releve),
      onTest(gives(T.perdus, 'track', '1'), 'testFailure', 'Agilité', 9),
      onTest(gives(T.sauves, 'track', '4'), 'testSuccess', 'Agilité', 9),
      hubRequires('sa-estime-guet'),
      requires(L.passe),
      requires(L.invitation),
    ]),
    enemy({
      name: 'Bandits',
      hp: 5,
      count: 2,
      countMax: 3,
      countCondition: 'Camp alerté',
      groupNote: "Lance l'intention une fois par bandit encore debout.",
      attack: text('2d6 + Force ≥ 7 inflige 2 dégâts à un bandit. Chaque bandit a 5 PV : une ligne de 5 cases par bandit.'),
      intentDie: '1d6',
      intentNote: 'à lancer après ton action',
      intents: [
        intent('1–2', text('Il hésite.')),
        intent('3–5', text('Coup de coutelas : tu perds 2 PV.'), 2),
        intent('6', text("Il se sert d'un otage comme bouclier : barre 1 otage s'il n'est pas déjà sauvé.")),
      ],
      combat: { stat: 'Force', threshold: 7, damage: 2, variant: null, preparation: null },
    }),
  ];
  sheet.faces[1].blocks = [
    consequences("Après l'assaut", [
      para(
        "Quelle que soit ton approche, la Pie a filé vers sa hutte sur l'île du gué avec le sel de la Guilde. Les otages que tu n'as pas sauvés sont avec elle. Si tu as ",
        lm('Vu par les feux', L.feux),
        ', des lueurs pâles entourent l\'île : toute torche allumée au jour 5 attire un feu follet (lance 1d6 par tour de combat, sur 1 perds 2 PV).',
      ),
    ], [requires(L.feux)]),
    endBanner('Fin du jour 4', NO_FIRE),
    nightList(CAMP_NIGHT),
  ];
  return sheet;
}

function day5(): Sheet {
  const sheet = createSheet('single', 'day', [5]);
  sheet.faces[0].blocks = [
    dayHeader(5, '', '', '✕'),
    createBlock('pageTitle', { text: 'La Pie' }),
    step('Sur la passerelle', [
      para("La Pie t'attend, dague à la main, les derniers otages derrière elle. « La Guilde a coupé les salaires de moitié. Ces hommes travaillaient pour rien. Moi, je leur rends leur part. »"),
      list(
        rich(
          bold('Parler'),
          ' (seulement avec ',
          hubLm('Message de la Pie', 'sa-message-pie'),
          ' ou ',
          lm('Invitation', L.invitation),
          ') : ',
          testTag('Esprit', 9),
          ', +2 si tu as ',
          creuxval('La mine', 'fermée', CREUXVAL.mine),
          ', car elle vient de Creuxval et a tout perdu avec la mine. Réussite : elle libère les otages restants et rejoint les Vasières. Échec : combat.',
        ),
        rich(bold('Combattre'), '.'),
      ),
    ], [
      hubRequires('sa-message-pie'),
      requires(L.invitation),
      { verb: 'requires', target: { kind: 'echo', id: CREUXVAL.mine, outcome: 'fermée', pack: CREUXVAL.id }, quantity: '', certainty: 'possible' },
      onTest(gives(T.sauves, 'track', '4'), 'testSuccess', 'Esprit', 9),
    ]),
    enemy({
      name: 'La Pie',
      hp: 12,
      attack: text('2d6 + Force ≥ 8 inflige 2 dégâts.'),
      intentDie: '1d6',
      intentNote: 'à lancer après ton action',
      intents: [
        intent('1', text('Plume : une dague lancée, tu perds 2 PV.'), 2),
        intent('2–3', text('Feinte : ta prochaine attaque prend −1.'), 0, -1),
        intent('4–5', text('Coup double : tu perds 3 PV.'), 3),
        intent('6', text('Si elle a 6 PV ou moins, elle saute dans la Brume : le combat s\'arrête, elle est en fuite. Sinon, elle recule.')),
      ],
      combat: { stat: 'Force', threshold: 8, damage: 2, variant: null, preparation: null },
    }),
  ];
  sheet.faces[1].blocks = [
    consequences('Après la rencontre', [
      para(
        "Si tu l'as tuée, ses hommes jettent leurs armes. Dans sa hutte, des comptes tenus au propre : chaque sac volé a été redistribué aux familles des sauniers. Si elle a fui, une plume noire flotte sur l'eau : « On se reverra. » Si tu l'as ralliée, elle te rend le sel de la Guilde « pour cette fois ».",
      ),
    ]),
    endBanner("Fin de l'expédition", 'Ouvre la face 3 de la chemise.'),
  ];
  return sheet;
}

const loc = (id: string) => crossKey(SALICORNE.id, id);

function returnSheet(): Sheet {
  const sheet: Sheet = { ...createSheet('double', 'return'), name: 'Retour à Salicorne' };
  sheet.faces[0].blocks = [
    dayHeader(2, '', '', '■'),
    createBlock('pageTitle', { text: 'Le port' }),
    step("L'arrivée", [
      para('Selon les otages ramenés : 4, le port t\'acclame et Mado pleure dans ta chemise ; 1 à 3, les familles se partagent la joie et le deuil ; 0, le port se tait à ton passage.'),
      para('Au dos de la chemise de Salicorne, coche « Otages du Gué-Noir : libérés » (au moins 1 rentré) ou « perdus », et « Convois du sel : sécurisés » si la Pie est morte ou ralliée.'),
    ], [
      hubState('gives', 'sa-otages', 'libérés'),
      hubState('gives', 'sa-otages', 'perdus'),
      hubState('gives', 'sa-convois', 'sécurisés'),
      // Read on the next faces: the market, the barracks and the guild that changed.
      hubState('requires', 'sa-convois', 'sécurisés'),
      hubEcho('sa-guet', 'méfiance'),
      hubEcho('sa-guilde', 'alliée'),
      hubEcho('sa-guilde', 'hostile'),
      onTest(gold('consumes', '3'), 'testFailure', 'Esprit', 8),
    ]),
    hint('Tu as 2 jours en ville, 2 visites par jour. Ouvre la double page.'),
  ];
  sheet.faces[1].blocks = [
    createBlock('locationChange', {
      title: 'Les lieux qui ont changé',
      note: 'Lis ces encarts au lieu du verso habituel du lieu.',
      entries: [
        { location: loc('sa-l1'), label: 'Port', condition: '', text: text('si au moins 3 otages sont rentrés, le travail paie 3 or au lieu de 2, et Ombline te passera gratuitement pour toujours.') },
        { location: loc('sa-l5'), label: 'Caserne du Guet', condition: '', text: text('la prime t\'attend. Si la Pie est ralliée, Brune Haussard refuse de te serrer la main : coche « Le Guet : méfiance » aux échos de Salicorne.') },
        { location: loc('sa-l2'), label: 'Marché', condition: '', text: text('si les convois sont sécurisés, les prix reviennent à la normale.') },
        { location: loc('sa-l6'), label: 'Vasières', condition: '', text: text('si la Pie est ralliée, ses gens y tiennent la rue. Plus de test d\'Agilité, plus de vol la nuit, et Pied-Mouillé te fait −1 or sur tout.') },
        { location: '', label: 'Guilde des Sauniers', condition: '', text: text('(au port) : si tu as rendu le sel, elle t\'offre 5 or ; coche « La Guilde : alliée ». Si la Pie est ralliée, coche « La Guilde : hostile ».') },
      ],
    }),
  ];
  sheet.faces[2].blocks = [
    createBlock('sectionTitle', { text: 'La première nuit' }),
    para(
      'Si la Pie est en fuite, une plume noire est plantée dans ta porte. ',
      testTag('Esprit', 8),
      " : réussite, tu trouves dessous un mot qui dit où elle se cache (note-le, une prochaine aventure s'en servira). Échec : on t'a volé 3 or.",
    ),
    endBanner('Nuit du retour, jour 1', 'Coche ce que tu fais cette nuit'),
    nightList(LODGING, 'Où dors-tu ?'),
    endBanner('Nuit du retour, jour 2', 'Coche ce que tu fais cette nuit'),
    nightList(LODGING, 'Où dors-tu ?'),
  ];
  sheet.faces[3].blocks = [
    step('Le tableau du Guet', [
      para('Les expéditions encore ouvertes :'),
      list(
        rich(
          bold('La crypte des Varlet'),
          ' (Expédition 2), si tu ne l\'as pas faite. C\'est alors la seconde expédition : ses ennemis ont +2 PV. Les lanternes du quartier bas sont toujours éteintes : coche « Lanternes : éteintes » au dos de la chemise de Salicorne.',
        ),
        rich(bold('Plus loin'), ' : si les deux expéditions sont faites, une caravane de la Guilde part vers le nord. C\'est le prochain hub de la campagne.'),
      ),
      createBlock('faceLink', { target: packTarget('varlet'), label: 'Partir pour la crypte des Varlet' }),
    ], [hubState('gives', 'sa-lanternes', 'éteintes')]),
  ];
  return sheet;
}

export function gueNoirPack(): Pack {
  const pack = createPack('expedition');
  pack.id = GUE_NOIR.id;
  pack.number = 1;
  pack.title = GUE_NOIR.title;
  pack.shortTitle = 'Gué-Noir';
  pack.synopsis = 'Quatre sauniers, une rançon que personne ne paiera, et une voleuse qui ne tue jamais. Pour l\'instant.';
  pack.newRule = 'la Brume';
  pack.freeOrder = 'si tu as déjà fini une expédition depuis Salicorne, chaque ennemi a +2 PV.';
  pack.links = { hub: { pack: SALICORNE.id, title: SALICORNE.title, shortTitle: SALICORNE.shortTitle } };
  pack.firstStepNumber = 1;
  pack.nightRows = [
    { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
    { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
  ];

  pack.data.environments = [
    { id: BRUME, name: 'Brume', icon: '◌', rule: "On s'y perd : les tests d'orientation se font en Esprit, et Vision nocturne n'aide pas." },
  ];
  pack.data.defeats = [
    {
      id: 'gn-def-marais',
      symbol: '◌',
      title: 'Dans les marais (jours 1 à 3)',
      text: [text('Ombline te repêche dans les roseaux. Perds la moitié de ton or et coche 1 case du compte à rebours de la Pie.'), text('Reprends le lendemain avec la moitié de tes PV max.')],
    },
    {
      id: 'gn-def-camp',
      symbol: '✕',
      title: 'Au camp (jours 4 et 5)',
      text: [rich('On te jette dans la cage avec les otages. Le lendemain : ', testTag('Agilité', 8), " pour t'évader. Échec : barre 1 otage."), text('Puis reprends au jour suivant avec la moitié de tes PV max.')],
    },
  ];
  pack.data.landmarks = [
    { id: L.feux, name: 'Vu par les feux', reminder: '', removable: false },
    { id: L.releve, name: 'Relève de la garde', reminder: 'Discrétion : −2 au ND.', removable: false },
    { id: L.passe, name: 'Mot de passe', reminder: 'Entrée sans test.', removable: false },
    { id: L.roseaux, name: 'Chemin des roseaux', reminder: "+2 à la discrétion et à l'otage isolé.", removable: false },
    { id: L.alerte, name: 'Camp alerté', reminder: '+1 au ND du jour 4, un bandit de plus.', removable: false },
    { id: L.invitation, name: 'Invitation', reminder: 'Dialogue avec la Pie.', removable: false },
    { id: L.pieges, name: 'Pièges posés', reminder: 'Premier groupe : −3 PV.', removable: false },
  ];
  pack.data.tracks = [
    { id: T.sauves, name: 'Sauvés', boxes: 4, countdown: false },
    { id: T.perdus, name: 'Perdus', boxes: 4, countdown: true },
    { id: T.pie, name: 'Compte à rebours de la Pie', boxes: 4, countdown: true },
  ];
  pack.data.echoes = [
    { id: 'gn-otages', subject: 'Otages du Gué-Noir', outcomes: ['tous', 'certains', 'aucun'] },
    { id: 'gn-pie', subject: 'La Pie', outcomes: ['morte', 'en fuite', 'ralliée'] },
  ];

  const back = returnSheet();
  pack.sheets = [day1(), days23(), day4(), day5(), back];

  const folder = createFolder('expedition');
  folder.faces[0].blocks = [
    createBlock('faceNote', { text: 'Face 1 · couverture' }),
    createBlock('packNumber'),
    createBlock('pageTitle', { text: pack.title }),
    createBlock('illustration', { image: GUE_NOIR_COVER, alt: COVER_ALT }),
    createBlock('synopsis'),
    createBlock('techSheet'),
  ];
  const rule = (term: string, ...rest: Parameters<typeof rich>) => ({ term: text(term), text: rich(...rest) });
  folder.faces[1].blocks = [
    createBlock('faceNote', { text: 'Face 2 · revers de la couverture' }),
    createBlock('pageTitle', { text: 'Si tu tombes' }),
    ...pack.data.defeats.map((d) => createBlock('defeatBox', { defeat: d.id })),
    createBlock('rulesBox', {
      rules: [
        rule(
          '◌ Brume',
          "on s'y perd. Les tests d'orientation se font en Esprit, et Vision nocturne n'aide pas. À chaque charge de torche barrée en Brume, lance 1d6 : sur 1, un feu follet te brûle, perds 2 PV.",
        ),
        rule('Les otages', '4 cases sur la feuille de quêtes. Certains échecs en font perdre un, certains choix en sauvent un tout de suite.'),
        rule('Le compte à rebours de la Pie', "4 cases, 1 par nuit. S'il est plein avant le jour 4, la Pie déplace son camp : barre 2 otages."),
        rule('Pas de feu près du camp', 'les nuits 2 à 4, faire du feu coche ', lm('Camp alerté', L.alerte), '.'),
      ],
    }),
  ];
  folder.faces[2].blocks = [
    createBlock('faceNote', { text: "Face 3 · visible une fois l'expédition finie" }),
    createBlock('pageTitle', { text: 'Les comptes du gué' }),
    step('Épilogue', [
      list(
        text('Si les quatre otages sont rentrés, les familles des sauniers t\'attendront au port.'),
        text('Si la Pie est ralliée, les convois ne seront plus attaqués, mais la Guilde a perdu sa cargaison et le sait.'),
        text('Si elle est en fuite, la plume noire reviendra un jour.'),
      ),
    ]),
    step('Récompenses', [
      list(
        text('Mado verse 3 or par otage ramené.'),
        text('La prime du Guet donne 10 or si au moins 3 otages sont rentrés.'),
        text('+1 à la caractéristique de ton choix si la Pie est vaincue ou ralliée.'),
        text('Coche tes échos au dos de cette chemise, puis ouvre la feuille Retour à Salicorne.'),
      ),
    ], [gives('gn-otages', 'echo'), gives('gn-pie', 'echo'), gold('gives', '3 à 22')]),
    createBlock('faceLink', { target: faceTarget(back.id, 0), label: 'Ouvrir le retour à Salicorne' }),
  ];
  folder.faces[3].blocks = [
    createBlock('faceNote', { text: 'Face 4 · dos' }),
    createBlock('pageTitle', { text: pack.title }),
    createBlock('sectionTitle', { text: 'Échos' }),
    createBlock('faceNote', { text: '« Si tu as La Pie : ralliée (Les otages du Gué-Noir)… »' }),
    ...pack.data.echoes.map((e) => createBlock('echoLine', { echo: e.id, state: '' })),
    createBlock('sectionTitle', { text: 'Journal' }),
    createBlock('freeText', { placeholder: "Ce qui s'est passé au gué…", lines: 3 }),
    createBlock('pocket', {
      sheetName: 'Feuille de quêtes · Gué-Noir',
      sheetText: 'Otages, compte à rebours de la Pie et repères.',
      title: 'Pochette',
      text: 'Pendant la partie, la feuille de quêtes vit dans le rabat droit. Une fois le pack fini, glisse-la ici.',
    }),
  ];
  pack.folder = folder;

  pack.questFlap.faces[0].blocks = [
    createBlock('faceNote', { text: 'Feuille de quêtes du Gué-Noir.' }),
    createBlock('counter', { resource: '', label: "Jour de l'expédition", start: null, max: null }),
    createBlock('sectionTitle', { text: 'Les otages' }),
    createBlock('track', { track: T.sauves, label: '', boxes: 4, countdown: false }),
    createBlock('track', { track: T.perdus, label: '', boxes: 4, countdown: true }),
    createBlock('sectionTitle', { text: 'Compte à rebours de la Pie' }),
    createBlock('track', { track: T.pie, label: ' ', boxes: 4, countdown: true }),
    createBlock('faceNote', { text: '1 case par nuit. Plein avant le jour 4 : barre 2 otages.' }),
    createBlock('sectionTitle', { text: 'Repères du pack' }),
    ...pack.data.landmarks.map((l) => createBlock('checkbox', { ref: { kind: 'landmark', id: l.id }, label: '', reminder: '' })),
    createBlock('sectionTitle', { text: 'Sel béni' }),
    createBlock('counter', { resource: crossKey(SALICORNE.id, 'sa-sel-beni'), label: 'Poignées (de Salicorne)', start: null, max: null }),
  ];
  return pack;
}
