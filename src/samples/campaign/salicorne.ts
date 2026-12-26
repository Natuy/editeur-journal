/**
 * Example hub of the campaign: « Salicorne, la cité du sel », reproduced in
 * full from docs/prototype/campagne.html (lot 8): the reference sheets (rules,
 * map, index of the locations, calendar; the nights), the seven locations,
 * the dated events and the chemise with its departure. The arrival points to
 * the echoes of Creuxval (lot 6).
 */
import { LEGACY_STATS } from '../../model/player';
import { faceTarget } from '../../model/hub';
import { createBlock, createFolder, createPack, createSheet } from '../../model/pack';
import { bold, crossEchoRef, echoRef, keyword, rich, testTag, text } from '../../model/richtext';
import type { Block, Effect, HubEvent, ListItem, Location, NightRow, Pack, RichText, Sheet } from '../../model/types';

/** Id of « Le chant sous Creuxval » (its pack.json) and of its echoes. */
export const CREUXVAL = {
  id: 'creuxval',
  title: 'Le chant sous Creuxval',
  joris: 'ec00t',
  verChantre: 'ec00u',
  village: 'ec00v',
  mine: 'ec00w',
} as const;

/** Expeditions leaving from the hub: its locations react to their echoes. */
const GUE_NOIR = { id: 'gue-noir', title: 'Les otages du Gué-Noir' } as const;
const VARLET = { id: 'varlet', title: 'La crypte des Varlet' } as const;

/** Map of the city, used on the cover and on the reference sheet. */
export const MAP_IMAGE = 'images/salicorne-carte.svg';
const MAP_ALT = "Carte de Salicorne : le fleuve, le port, le marché, l'auberge, le Prieuré, la caserne, les Vasières et la maison Varlet";

// ---- Writing helpers ----

const step = (title: string, children: Block[], effects: Effect[] = []): Block => ({ ...createBlock('step', { title }), children, effects });
const para = (...parts: (string | RichText[number])[]) => createBlock('paragraph', { text: rich(...parts) });
const list = (...items: RichText[]): Block => createBlock('list', { items: items.map((t): ListItem => ({ text: t, sub: [] })) });
const lm = (label: string, id: string) => keyword(label, { kind: 'landmark', id });
const quest = (label: string, id: string) => keyword(label, { kind: 'quest', id });
const cx = (subject: string, outcome: string, echo: string) => crossEchoRef(subject, outcome, CREUXVAL.title, CREUXVAL.id, echo);
/** An echo of Salicorne, read by one of its locations. */
const own = (subject: string, outcome: string, echo: string) => echoRef(subject, outcome, '', echo);
const gives = (id: string, kind: Effect['target']['kind'] = 'landmark', quantity = ''): Effect => ({ verb: 'gives', target: { kind, id }, quantity, certainty: 'possible' });
const onTest = (effect: Effect, kind: 'testSuccess' | 'testFailure', stat: string, nd: number): Effect => ({ ...effect, condition: { kind, stat: LEGACY_STATS[stat], nd } });
const has = (id: string): Effect => ({ verb: 'requires', target: { kind: 'landmark', id }, quantity: '', certainty: 'possible' });
const gold = (verb: 'gives' | 'consumes', quantity: string): Effect => ({ verb, target: { kind: 'resource', id: 'game:or' }, quantity, certainty: 'possible' });
const needsEcho = (echo: string, outcome: string): Effect => ({ verb: 'requires', target: { kind: 'echo', id: echo, outcome, pack: CREUXVAL.id }, quantity: '', certainty: 'possible' });

/** Landmarks of the hub (feuille de quêtes de Salicorne). */
const L = {
  port: 'sa-contact-port',
  guet: 'sa-estime-guet',
  ami: 'sa-ami-vasieres',
  passage: 'sa-passage',
  aubeline: 'sa-benediction',
  ysolde: 'sa-promesse',
  pie: 'sa-rumeur-pie',
  sales: 'sa-rumeur-sales',
  message: 'sa-message-pie',
} as const;
const Q = { convoi: 'sa-q-convoi', morts: 'sa-q-morts' } as const;

const LOCATIONS: { number: number; id: string; name: string; shortName?: string; defeat?: string; lockEvent?: string }[] = [
  { number: 1, id: 'sa-l1', name: 'Le port aux sauniers' },
  { number: 2, id: 'sa-l2', name: 'Le marché du sel' },
  { number: 3, id: 'sa-l3', name: "L'auberge de la Lanterne verte" },
  { number: 4, id: 'sa-l4', name: 'Le Prieuré des Lanternes' },
  { number: 5, id: 'sa-l5', name: 'La caserne du Guet' },
  { number: 6, id: 'sa-l6', name: 'Les Vasières, le quartier bas', shortName: 'Les Vasières', defeat: '◆' },
  { number: 7, id: 'sa-l7', name: 'La maison Varlet', lockEvent: 'sa-e2' },
];

const EVENTS: HubEvent[] = [
  { id: 'sa-ea', day: 1, code: 'A', name: "L'arrivée", summary: 'Une seule visite ce jour-là' },
  { id: 'sa-e1', day: 2, code: 'E1', name: 'Le convoi vide', summary: "Débloque l'expédition 1" },
  { id: 'sa-e2', day: 4, code: 'E2', name: 'La nuit sans lanternes', summary: "Débloque la maison Varlet et l'expédition 2" },
  { id: 'sa-e3', day: 5, code: 'E3', name: 'La foire au sel', summary: 'Prix −1 or au marché ce jour-là' },
  { id: 'sa-e4', day: 6, code: 'E4', name: 'Le départ', summary: 'Une visite le matin, puis la face 3 de la chemise' },
];

/** Where to sleep: the group of the night lists, after the common rows (Journée, Ration). */
export const LODGING: NightRow[] = [
  { action: 'Auberge (2 or)', status: 'either', effect: '−3 fatigue, +1 PV', quest: false, group: true },
  { action: 'Dortoir du Prieuré', status: 'either', effect: '−2 fatigue', quest: false, group: true },
  { action: 'Dehors, aux Vasières', status: 'either', effect: '−1 fatigue, 1d6 : sur 1, −2 or', quest: false, group: true },
];

// ---- Sheets ----

/** Feuille 0 · La carte: consulted at any time. */
function mapSheet(): Sheet {
  const sheet: Sheet = { ...createSheet('double', 'reference'), name: 'La carte' };
  const rule = (term: string, line: string) => ({ term: [], text: rich(bold(term), line) });
  sheet.faces[0].blocks = [
    createBlock('pageTitle', { text: 'Le séjour à Salicorne' }),
    createBlock('lede', { text: text('Cette feuille ne se joue pas : elle reste devant les feuilles de lieux et se consulte à tout moment.') }),
    createBlock('rulesBox', {
      rules: [
        rule('Deux visites par jour', ", le matin et l'après-midi, dans les lieux de la carte. Le jour 1, l'arrivée prend la matinée : une seule visite."),
        rule('Première visite = recto, visites suivantes = verso.', " On ne retourne la feuille d'un lieu qu'après avoir joué tout son recto."),
        rule('Événements datés', ' : le calendrier dit quelle feuille lire au début de quel jour, avant la première visite. Son verso se lit le lendemain matin.'),
        rule("Pas d'Obscur en ville", ' : aucune charge de torche à barrer en journée.'),
        rule('Le logement remplace la torche', ' : la nuit, tu choisis où dormir, et ce choix donne ta récupération.'),
        rule('Repères du hub', ' : coche-les sur la feuille de quêtes de Salicorne. Les expéditions y renverront avec la mention « (Salicorne) ».'),
      ],
    }),
  ];
  sheet.faces[1].blocks = [createBlock('pageTitle', { text: 'Salicorne' }), createBlock('illustration', { image: MAP_IMAGE, alt: MAP_ALT })];
  sheet.faces[2].blocks = [
    createBlock('sectionTitle', { text: 'Les lieux' }),
    createBlock('faceNote', { text: 'Coche un lieu quand tu as joué son recto.' }),
    createBlock('locationIndex'),
    createBlock('daySlots'),
  ];
  sheet.faces[3].blocks = [createBlock('pageTitle', { text: 'Le calendrier' }), createBlock('calendar')];
  return sheet;
}

/**
 * The nights of the stay. In the prototype they follow the calendar on face 4
 * of the map; five night lists do not fit on an A4 face, so they have their
 * own reference sheet (three nights on the recto, two on the verso).
 */
function nightsSheet(): Sheet {
  const sheet: Sheet = { ...createSheet('single', 'reference'), name: 'Les nuits' };
  const night = (day: number) => [
    createBlock('endBanner', { title: `Nuit du jour ${day}`, instruction: 'Coche ce que tu fais' }),
    createBlock('nightList', { common: true, questTitle: '', rows: LODGING.map((r) => ({ ...r })), groupTitle: 'Où dors-tu ?' }),
  ];
  sheet.faces[0].blocks = [
    createBlock('pageTitle', { text: 'Les nuits' }),
    createBlock('faceNote', { text: 'Une liste par nuit : coche ce que tu fais.' }),
    ...[1, 2, 3].flatMap(night),
  ];
  sheet.faces[1].blocks = [4, 5].flatMap(night);
  return sheet;
}

/** Face 4 of the map ends by sending to the nights. */
function linkNights(map: Sheet): void {
  map.faces[3].blocks.push(
    createBlock('sectionTitle', { text: 'Les nuits' }),
    createBlock('faceNote', { text: 'Une liste par nuit, sur la feuille « Les nuits » : coche ce que tu fais.' }),
  );
}

/** A location: header, title and content on each face; the verso ends with « Retour à la carte ». */
function locationSheet(id: string, name: string, recto: Block[], verso: Block[], back: string): Sheet {
  const sheet: Sheet = { ...createSheet('single', 'location'), item: id };
  sheet.faces[0].blocks = [createBlock('locationHeader'), createBlock('pageTitle', { text: name }), ...recto];
  sheet.faces[1].blocks = [
    createBlock('locationHeader'),
    createBlock('pageTitle', { text: name }),
    ...verso,
    createBlock('faceLink', { target: back, label: 'Retour à la carte' }),
  ];
  return sheet;
}

function locationSheets(map: Sheet): Sheet[] {
  const back = faceTarget(map.id, 1);
  return [
    locationSheet(
      'sa-l1',
      'Le port aux sauniers',
      [
        step(
          'Les barges',
          [
            para('Des barges à fond plat déchargent des sacs de sel gris. La contremaîtresse Mado Ferraille hurle des ordres à des dockers trop peu nombreux.'),
            list(
              rich('Aide au déchargement : +2 fatigue et ', testTag('Force', 8), '. Réussite : +4 or et coche ', lm('Contact au port', L.port), '. Échec : +2 or.'),
              rich('Observe les barges : ', testTag('Esprit', 7), '. Réussite : les coques portent des entailles de flèches. Coche ', lm('Rumeur : la Pie', L.pie), '.'),
            ),
          ],
          [gives('game:fatigue', 'resource', '2'), onTest(gives(L.port), 'testSuccess', 'Force', 8), onTest(gold('gives', '4'), 'testSuccess', 'Force', 8), onTest(gold('gives', '2'), 'testFailure', 'Force', 8), onTest(gives(L.pie), 'testSuccess', 'Esprit', 7)],
        ),
        step(
          'Un visage connu',
          [
            para(
              'Si tu as ',
              bold('Joris : sauvé'),
              ' et ',
              cx('La mine', 'fermée', CREUXVAL.mine),
              ', Joris est là, un sac sur l\'épaule. « Plus d\'argent à Creuxval, alors je porte du sel. » Coche ',
              lm('Contact au port', L.port),
              ' sans test.',
            ),
          ],
          [needsEcho(CREUXVAL.joris, 'sauvé'), needsEcho(CREUXVAL.mine, 'fermée'), gives(L.port)],
        ),
      ],
      [
        list(
          text('Travail à la journée : +2 fatigue, +2 or (une fois par jour).'),
          rich('Le passeur Ombline : traverser les marais coûte 3 or (gratuit avec ', lm('Contact au port', L.port), "). C'est le départ de l'expédition 1."),
          rich('Si tu as ', own('Otages du Gué-Noir', 'libérés', 'sa-otages'), ', le travail paie 3 or au lieu de 2, et Ombline te passe gratuitement pour toujours.'),
          rich('Si tu as ', own('La Guilde des Sauniers', 'hostile', 'sa-guilde'), ', ses commis te tournent le dos sur les quais.'),
        ),
      ],
      back,
    ),
    locationSheet(
      'sa-l2',
      'Le marché du sel',
      [
        step('Les étals', [
          para(
            'Des étals de sel blanc, gris, rose, et des lanternes à vendre partout. Si tu as ',
            cx('La mine', 'fermée', CREUXVAL.mine),
            ", les marchands se plaignent : l'argent manque, tout coûte 1 or de plus. Coche « Prix au marché : +1 or » au dos de la chemise.",
          ),
        ], [needsEcho(CREUXVAL.mine, 'fermée'), { verb: 'gives', target: { kind: 'echo', id: 'sa-prix', outcome: '+1 or' }, quantity: '', certainty: 'possible' }]),
        step(
          'Une main dans ta bourse',
          [
            para(
              testTag('Agilité', 8),
              '. Échec : perds 2 or. Réussite : tu attrapes un gamin des Vasières. Relâche-le pour cocher ',
              lm('Ami des Vasières', L.ami),
              ', ou livre-le au Guet pour 1 or.',
            ),
          ],
          [onTest(gold('consumes', '2'), 'testFailure', 'Agilité', 8), onTest(gives(L.ami), 'testSuccess', 'Agilité', 8)],
        ),
      ],
      [
        createBlock('shop', {
          variant: 'items',
          items: [
            { name: 'Ration', detail: '', price: '1 or', effect: '+1 PV la nuit' },
            { name: 'Torche', detail: '3 charges', price: '2 or', effect: 'Lumière hors de la ville' },
            { name: 'Bandage', detail: '', price: '2 or', effect: 'Soigne 3 PV, à tout moment' },
            { name: 'Corde', detail: '', price: '2 or', effect: '+2 aux éboulements et aux chutes' },
            { name: 'Huile de lanterne', detail: '', price: '1 or', effect: 'Demandée par le Prieuré', resource: 'sa-huile' },
            { name: 'Sel béni', detail: 'une poignée', price: '3 or', effect: 'Contre les Salés, expédition 2', resource: 'sa-sel-beni' },
          ],
          priceNote: 'Prix de base : +1 or si « Prix au marché : +1 or » est coché, −1 or le jour de la foire.',
        }),
        list(
          rich('Si tu as ', own('Convois du sel', 'sécurisés', 'sa-convois'), ', les prix reviennent à la normale : efface « Prix au marché : +1 or ».'),
          rich('Si tu as ', own('Crypte des Varlet', 'scellée', 'sa-crypte'), ' ou ', bold('purifiée'), ', le sel béni tombe à 2 or. Si elle est ', bold('ouverte'), ', il monte à 5 or.'),
        ),
      ],
      back,
    ),
    locationSheet(
      'sa-l3',
      "L'auberge de la Lanterne verte",
      [
        step(
          'Hortense',
          [
            para("L'aubergiste Hortense essuie un comptoir qui ne voit plus de clients. « Les convois ne passent plus, les marins ne boivent plus. » Elle t'offre un verre et une rumeur : lance 1d6."),
            list(
              rich(bold('1–2'), ' : « Celle qui pille les convois, on l\'appelle la Pie. Elle ne tue jamais. » Coche ', lm('Rumeur : la Pie', L.pie), '.'),
              rich(bold('3–4'), ' : « Les morts du quartier bas avaient du sel plein la bouche. » Coche ', lm('Rumeur : les Salés', L.sales), '.'),
              rich(bold('5–6'), ' : « La Guilde a baissé les salaires des sauniers. Étonne-toi qu\'ils partent. » Aucun repère, mais retiens-le.'),
            ),
          ],
          [gives(L.pie), gives(L.sales)],
        ),
      ],
      [list(text('Une rumeur : 1 or, lance 1d6 sur la table du recto.'), text("Le lit de l'auberge se choisit dans la liste de nuit (2 or)."))],
      back,
    ),
    locationSheet(
      'sa-l4',
      'Le Prieuré des Lanternes',
      [
        step(
          'Mère Aubeline',
          [
            para('Mère Aubeline veille sur les lanternes de la ville, allumées jour et nuit. « La lumière garde les morts dans le marais. Mais elle attire aussi ce qui y vit. » Elle manque d\'huile.'),
            list(
              rich('Donne-lui 2 huiles de lanterne : coche ', lm('Bénédiction d\'Aubeline', L.aubeline), ' et reçois une poignée de sel béni.'),
              rich('Si tu as ', cx('Le Ver-Chantre', 'bercé', CREUXVAL.verChantre), ', elle s\'anime : « Tu as bercé un dormeur ? » Coche ', lm('Bénédiction d\'Aubeline', L.aubeline), ' sans payer, avec la poignée de sel béni.'),
            ),
          ],
          [
            { verb: 'consumes', target: { kind: 'resource', id: 'sa-huile' }, quantity: '2', certainty: 'possible' },
            gives(L.aubeline),
            { verb: 'gives', target: { kind: 'resource', id: 'sa-sel-beni' }, quantity: '1', certainty: 'possible' },
            needsEcho(CREUXVAL.verChantre, 'bercé'),
          ],
        ),
      ],
      [
        list(
          text('Soins : 1 or pour 2 PV, au plus 6 PV par visite.'),
          text('Étude : 6 or, +1 Esprit, une fois pendant le séjour.'),
          text('Le dortoir gratuit se choisit dans la liste de nuit.'),
          rich('Si tu as ', own('Lanternes du quartier bas', 'rallumées', 'sa-lanternes'), ', Mère Aubeline te soigne gratuitement.'),
          rich('Si tu as ', own('Crypte des Varlet', 'ouverte', 'sa-crypte'), ', les soins coûtent 2 or pour 2 PV.'),
        ),
      ],
      back,
    ),
    locationSheet(
      'sa-l5',
      'La caserne du Guet',
      [
        step(
          'La capitaine',
          [
            para('La capitaine Brune Haussard a douze gardes pour une ville entière. Elle te jauge. « Tu sais te battre ? »'),
            list(
              rich("Accepte une passe d'armes : ", testTag('Force', 9), '. Réussite : coche ', lm('Estime du Guet', L.guet), '. Échec : +1 fatigue, elle rit quand même.'),
              rich('Si tu as ', cx('Creuxval', 'ami', CREUXVAL.village), ', Aubin lui a écrit : coche ', lm('Estime du Guet', L.guet), ' sans test.'),
            ),
          ],
          [onTest(gives(L.guet), 'testSuccess', 'Force', 9), onTest(gives('game:fatigue', 'resource', '1'), 'testFailure', 'Force', 9), needsEcho(CREUXVAL.village, 'ami')],
        ),
      ],
      [
        list(
          text('Entraînement : 6 or, +1 Force ou +1 Agilité, une fois pendant le séjour.'),
          text('Tableau des primes : il affiche les expéditions débloquées et leur récompense.'),
          rich('Si tu as ', own('Le Guet', 'méfiance', 'sa-guet'), ', Brune Haussard refuse de te serrer la main.'),
        ),
      ],
      back,
    ),
    locationSheet(
      'sa-l6',
      'Les Vasières, le quartier bas',
      [
        step('Au ras de la vase', [para('Des cabanes sur pilotis au ras de la vase. Les lanternes y sont plus rares. ', testTag('Agilité', 7), ' pour éviter les mauvaises rencontres : échec, perds 2 PV.')], [
          onTest({ verb: 'consumes', target: { kind: 'resource', id: 'game:pv' }, quantity: '2', certainty: 'possible' }, 'testFailure', 'Agilité', 7),
        ]),
        step(
          'Des réfugiés',
          [para('Si tu as ', bold('La mine : fermée'), ' ou ', cx('La mine', 'noyée', CREUXVAL.mine), ', des familles de Creuxval ont échoué ici. Elles te reconnaissent. Coche ', lm('Ami des Vasières', L.ami), '.')],
          [needsEcho(CREUXVAL.mine, 'fermée'), needsEcho(CREUXVAL.mine, 'noyée'), gives(L.ami)],
        ),
        step(
          'Fulbert',
          [para('Un vieux saunier, Fulbert, parle des Varlet : « Leurs morts, ils ne les enterrent pas. Ils les salent. » Si tu as ', lm('Ami des Vasières', L.ami), ', il te montre un ancien boyau des salines : coche ', lm('Passage des Vasières', L.passage), '.')],
          [{ verb: 'requires', target: { kind: 'landmark', id: L.ami }, quantity: '', certainty: 'possible' }, gives(L.passage)],
        ),
      ],
      [
        list(
          text("Le contrebandier Pied-Mouillé vend de la poudre noire (3 or) et rachète les objets d'expédition à moitié prix."),
          rich('Si tu as ', lm('Ami des Vasières', L.ami), ", plus de test d'Agilité en arrivant."),
          rich("Si tu n'avais pas ", lm('Ami des Vasières', L.ami), " au recto et que tu l'as maintenant, Fulbert te montre le boyau : coche ", lm('Passage des Vasières', L.passage), '.'),
          rich('Si tu as ', crossEchoRef('La Pie', 'ralliée', GUE_NOIR.title, GUE_NOIR.id, 'gn-pie'), ", ses gens tiennent la rue : plus de test d'Agilité, plus de vol la nuit, et Pied-Mouillé te fait −1 or sur tout."),
          rich('Si tu as ', own('Le quartier bas', 'ami', 'sa-quartier'), ', les familles ont repris les salines abandonnées des Varlet.'),
        ),
      ],
      back,
    ),
    locationSheet(
      'sa-l7',
      'La maison Varlet',
      [
        createBlock('lockNotice'),
        {
          // The 15 or are paid, and counted, in the rewards of the Varlet expedition.
          dismissed: ['declare|gives|resource|game:or|||15'],
          ...step(
            'Dame Ysolde',
            [
              para(
                'Dame Ysolde Varlet reçoit en noir. Son fils Bastien est descendu dans la crypte familiale il y a trois nuits, et depuis, les lanternes du quartier bas s\'éteignent. Elle t\'offre 15 or pour le ramener et refermer la crypte. Si tu acceptes, coche ',
                lm('Promesse à Ysolde', L.ysolde),
                '.',
              ),
            ],
            [gives(L.ysolde)],
          ),
        } as Block,
      ],
      [list(rich('Ysolde avance 5 or sur la récompense si tu as ', lm('Promesse à Ysolde', L.ysolde), ' (une seule fois).'), rich('Si tu as ', crossEchoRef('Bastien', 'sauvé', VARLET.title, VARLET.id, 'va-bastien'), ' et ', own('Crypte des Varlet', 'scellée', 'sa-crypte'), ', Ysolde te jure une dette : écris « Dette des Varlet » dans tes notes.'))],
      back,
    ),
  ];
}

/** An event: day header, title, one step and the turn hint; the verso is read the next morning. */
function eventSheet(event: HubEvent, title: string, recto: Block, hint: string, morning: string, verso: Block[], effects: Effect[] = []): Sheet {
  const sheet: Sheet = { ...createSheet('single', 'event', [event.day]), item: event.id };
  sheet.faces[0].blocks = [
    createBlock('dayHeader', { day: event.day, subtitle: '', environment: '', defeatSymbol: '●' }),
    createBlock('pageTitle', { text: title }),
    recto,
    createBlock('turnHint', { text: text(hint) }),
  ];
  sheet.faces[1].blocks = [{ ...createBlock('consequences', { title: morning }), children: verso, effects }];
  return sheet;
}

function eventSheets(folderId: string): Sheet[] {
  const [arrival, convoi, nuit, foire, depart] = EVENTS;
  const tomorrow = 'Retourne cette feuille demain matin.';
  return [
    eventSheet(
      arrival,
      'La porte du Sel',
      step(
        'Le péage',
        [
          para("Le colporteur te laisse à la porte du Sel, où un garde fait payer le péage : 1 or. Au-delà, des ruelles sur pilotis, et une lanterne allumée tous les dix pas, même en plein jour."),
          list(
            rich('Si tu as ', cx('Creuxval', 'méfiant', CREUXVAL.village), ', le garde a entendu parler de toi : 2 or de péage.'),
            rich('Si tu as ', cx('Joris', 'abandonné', CREUXVAL.joris), ", une lettre de Bertille t'attend au péage. Elle ne contient qu'une ligne : « Il est mort en t'attendant. » Garde-la dans tes notes."),
          ),
        ],
        [
          { verb: 'consumes', target: { kind: 'resource', id: 'game:or' }, quantity: '1 à 2', certainty: 'always' },
          needsEcho(CREUXVAL.village, 'méfiant'),
          needsEcho(CREUXVAL.joris, 'abandonné'),
        ],
      ),
      "Tu as le temps d'une seule visite aujourd'hui. Ouvre la carte. Retourne cette feuille demain matin.",
      'Au réveil',
      [
        para(
          "Si tu as dormi à l'auberge, Hortense t'apprend qu'une barge est attendue ce matin au port. Si tu as dormi au Prieuré, Mère Aubeline te demande de revenir la voir : « J'aurai peut-être besoin de bras. »",
        ),
      ],
    ),
    eventSheet(
      convoi,
      'Le convoi vide',
      step(
        'Le convoi',
        [
          para('Une barge accoste au port sans son sel, trois sauniers blessés à bord. Les bandits du Gué-Noir ont pris la cargaison et quatre hommes. Une flèche plantée dans le mât porte un message : 40 or de rançon avant la nouvelle lune.'),
          list(
            rich('Coche la quête ', quest('Le convoi du Gué-Noir', Q.convoi), " : l'expédition 1 est débloquée."),
            rich('Si tu as ', lm('Rumeur : la Pie', L.pie), ', tu reconnais sa marque : une plume noire nouée à la flèche.'),
          ),
        ],
        [has(L.pie)],
      ),
      tomorrow,
      'Au réveil du jour 3',
      [
        para(
          "La Guilde refuse de payer la rançon. Mado Ferraille fait le tour des tavernes pour réunir l'argent elle-même. Si tu as ",
          lm('Contact au port', L.port),
          ', elle te demande : « Tu irais les chercher ? » La capitaine Haussard affiche une prime de 10 or au Guet.',
        ),
      ],
      [has(L.port)],
    ),
    eventSheet(
      nuit,
      'La nuit sans lanternes',
      step(
        'Les lanternes éteintes',
        [
          para('Cette nuit, toutes les lanternes des Vasières se sont éteintes ensemble. Au matin, on a trouvé deux corps sur les pontons, la bouche pleine de sel. Les gens parlent de « Salés » remontés du marais.'),
          list(
            rich('Coche la quête ', quest('Les morts du quartier bas', Q.morts), ' et déverrouille la feuille 7 · La maison Varlet.'),
            rich('Si tu as dormi dehors dans les Vasières, tu les as vus passer : +2 fatigue, et coche ', lm('Rumeur : les Salés', L.sales), '.'),
          ),
        ],
        [gives('game:fatigue', 'resource', '2'), gives(L.sales)],
      ),
      tomorrow,
      'Au réveil du jour 5',
      [
        para(
          "Les sœurs du Prieuré rallument les lanternes une à une. Mère Aubeline murmure : « Elles ne se sont pas éteintes. On les a soufflées, d'en bas. » Si tu as ",
          lm('Promesse à Ysolde', L.ysolde),
          ", l'expédition 2 est officiellement la tienne.",
        ),
      ],
      [has(L.ysolde)],
    ),
    eventSheet(
      foire,
      'La foire au sel',
      step('La foire', [
        para("Toute la ville descend au marché pour la foire. Aujourd'hui seulement, chaque article du marché coûte 1 or de moins."),
        list(
          rich('Concours de force sur la place : ', testTag('Force', 9), ', +1 fatigue. Réussite : 5 or, et si tu as ', lm('Estime du Guet', L.guet), ', Brune Haussard te tape dans le dos devant tout le monde.'),
          rich('Si tu as ', lm('Rumeur : la Pie', L.pie), ", tu aperçois une femme à plume noire dans la foule. Elle disparaît avant que tu ne l'approches."),
        ),
      ], [gives('game:fatigue', 'resource', '1'), onTest(gold('gives', '5'), 'testSuccess', 'Force', 9), has(L.guet), has(L.pie)]),
      tomorrow,
      'Au réveil du jour 6',
      [para('Pendant la nuit, quelqu\'un a glissé une plume noire sous ta porte, avec un mot : « La Guilde vole les sauniers. Moi, je vole la Guilde. » Coche ', lm('Message de la Pie', L.message), '.')],
      [gives(L.message)],
    ),
    eventSheet(
      depart,
      'Le départ',
      step('Le dernier matin', [
        para("Tu as le temps d'une dernière visite ce matin. Ensuite, il faut choisir."),
        createBlock('faceLink', { target: faceTarget(folderId, 2), label: 'Ouvrir la face 3 de la chemise' }),
      ]),
      tomorrow,
      'Le retour générique',
      [
        para(
          "Ce verso ne se lit que si tu n'as aucune expédition à jouer. Deux jours plus tard, une caravane de sauniers t'emmène vers la prochaine ville. Coche les échos de Salicorne et range la chemise.",
        ),
      ],
    ),
  ];
}

export function salicornePack(): Pack {
  const pack = createPack('hub');
  pack.id = 'salicorne';
  pack.number = 2;
  pack.title = 'Salicorne, la cité du sel';
  pack.shortTitle = 'Salicorne';
  pack.synopsis =
    "La route de Creuxval t'a mené jusqu'aux marais. Ici, le sel vaut plus que l'argent, les lanternes ne s'éteignent jamais et personne ne sort après la troisième cloche. Mais depuis une semaine, les convois n'arrivent plus et, dans le quartier bas, les morts ont recommencé à marcher.";
  pack.setting = 'ville semi-ouverte';
  pack.newRule = 'visites, logement, État de la ville';
  pack.firstStepNumber = 1;
  // No torch in town: the lodging takes its place (« Où dors-tu ? »).
  pack.nightRows = [
    { action: 'Journée', status: 'mandatory', effect: '+2 fatigue', quest: false },
    { action: 'Ration', status: 'optional', effect: '+1 PV', quest: false },
  ];

  pack.data.defeats = [
    {
      id: 'sa-def-ville',
      symbol: '●',
      title: 'En ville',
      text: [
        text('Des sœurs du Prieuré des Lanternes te ramassent dans la rue. Laisse-leur la moitié de ton or.'),
        text('Tu reprends le lendemain, avec la moitié de tes PV max, et tu perds la visite du matin.'),
      ],
    },
    {
      id: 'sa-def-vasieres',
      symbol: '◆',
      title: 'Dans les Vasières',
      text: [
        text("On t'a détroussé dans la boue. Perds la moitié de ton or et un objet de ton choix noté sur ta fiche."),
        text('Tu te réveilles au Prieuré le lendemain, avec la moitié de tes PV max.'),
      ],
    },
    {
      id: 'sa-def-retour',
      symbol: '■',
      title: "Pendant un retour d'expédition",
      text: [text("Applique l'encart ● et écris « Salicorne : épuisé » dans tes notes : ton prochain départ en expédition se fait avec 4 de fatigue.")],
    },
  ];
  pack.data.landmarks = [
    { id: L.port, name: 'Contact au port', reminder: 'Passeur gratuit, +2 en orientation (Gué-Noir).', removable: false },
    { id: L.guet, name: 'Estime du Guet', reminder: "Deux gardes à l'assaut (Gué-Noir).", removable: false },
    { id: L.ami, name: 'Ami des Vasières', reminder: 'Plus de test en arrivant aux Vasières.', removable: false },
    { id: L.passage, name: 'Passage des Vasières', reminder: 'Boyau direct vers la crypte (Varlet).', removable: false },
    { id: L.aubeline, name: 'Bénédiction d\'Aubeline', reminder: '', removable: false },
    { id: L.ysolde, name: 'Promesse à Ysolde', reminder: 'Clé de la crypte, +2 pour convaincre Bastien.', removable: false },
    { id: L.pie, name: 'Rumeur : la Pie', reminder: '', removable: false },
    { id: L.sales, name: 'Rumeur : les Salés', reminder: 'Sel béni plus efficace (Varlet).', removable: false },
    { id: L.message, name: 'Message de la Pie', reminder: 'Invitation et dialogue avec la Pie.', removable: false },
  ];
  pack.data.quests = [
    { id: Q.convoi, name: 'Le convoi du Gué-Noir', main: false, steps: [] },
    { id: Q.morts, name: 'Les morts du quartier bas', main: false, steps: [] },
  ];
  pack.data.resources = [
    { id: 'sa-sel-beni', name: 'Sel béni (poignées)', start: 0, resale: '', object: false, shared: true },
    { id: 'sa-huile', name: 'Huile de lanterne', start: 0, resale: '', object: false, shared: false },
  ];
  pack.data.echoes = [
    { id: 'sa-guilde', subject: 'La Guilde des Sauniers', outcomes: ['alliée', 'neutre', 'hostile'] },
    { id: 'sa-guet', subject: 'Le Guet', outcomes: ['estime', 'neutre', 'méfiance'] },
    { id: 'sa-quartier', subject: 'Le quartier bas', outcomes: ['ami', 'inconnu'] },
    // State of the city, ticked and changed by the returns; nothing ticked is the situation at the start.
    { id: 'sa-convois', subject: 'Convois du sel', outcomes: ['sécurisés'] },
    { id: 'sa-otages', subject: 'Otages du Gué-Noir', outcomes: ['libérés', 'perdus'] },
    { id: 'sa-lanternes', subject: 'Lanternes du quartier bas', outcomes: ['éteintes', 'rallumées'] },
    { id: 'sa-crypte', subject: 'Crypte des Varlet', outcomes: ['scellée', 'purifiée', 'ouverte'] },
    { id: 'sa-prix', subject: 'Prix au marché', outcomes: ['+1 or'] },
  ];
  pack.data.locations = LOCATIONS.map(
    (l): Location => ({
      id: l.id,
      number: l.number,
      name: l.name,
      shortName: l.shortName ?? '',
      defeatSymbol: l.defeat ?? '●',
      lockKind: l.lockEvent ? 'event' : '',
      lockDay: 1,
      lockEvent: l.lockEvent ?? '',
    }),
  );
  pack.data.events = EVENTS.map((e) => ({ ...e }));
  pack.data.expeditions = [
    { id: 'sa-x1', pack: 'gue-noir', title: 'Les otages du Gué-Noir', day: 2, reward: '3 or par otage ramené, et la prime de 10 or du Guet' },
    { id: 'sa-x2', pack: 'varlet', title: 'La crypte des Varlet', day: 4, reward: '15 or si Bastien est sauvé' },
  ];

  const folder = createFolder('hub');
  const map = mapSheet();
  const nights = nightsSheet();
  linkNights(map);
  pack.sheets = [map, nights, ...locationSheets(map), ...eventSheets(folder.id)];

  // Chemise de hub (prototype: Chemise de Salicorne).
  folder.faces[0].blocks = [
    createBlock('faceNote', { text: 'Face 1 · couverture' }),
    createBlock('packNumber'),
    createBlock('pageTitle', { text: pack.title }),
    createBlock('illustration', { image: MAP_IMAGE, alt: MAP_ALT }),
    createBlock('synopsis'),
    createBlock('techSheet'),
  ];
  folder.faces[1].blocks = [
    createBlock('faceNote', { text: 'Face 2 · revers de la couverture' }),
    createBlock('pageTitle', { text: 'Si tu tombes' }),
    createBlock('lede', { text: text("Le titre de chaque jour et de chaque lieu indique l'encart à lire si tes PV tombent à 0.") }),
    ...pack.data.defeats.map((d) => createBlock('defeatBox', { defeat: d.id })),
  ];
  const lead = (start: string, rest: string) => ({ lead: start, text: text(rest) });
  folder.faces[2].blocks = [
    createBlock('faceNote', { text: "Face 3 · s'ouvre au jour 6, après l'événement « Le départ »" }),
    createBlock('pageTitle', { text: 'Le départ' }),
    createBlock('expeditionChoice', {
      expeditions: [],
      steps: [
        lead('Choisis ton expédition', 'parmi celles que tu as débloquées :'),
        lead('Note au dos de la chemise', "la mission que tu ne fais pas : elle continue sans toi. Sa feuille de retour dira ce qu'il s'en est passé."),
        lead('Fais ton sac.', 'Ton rabat Personnage part avec toi. La feuille de quêtes de Salicorne, avec ses repères, va dans la pochette : les expéditions la consulteront.'),
        lead('Ne range pas la chemise.', 'Elle attend ton retour.'),
      ],
      fallback: text("Si aucune expédition n'est débloquée, ou si tu ne possèdes aucun des deux packs, lis le verso de la feuille E4."),
    }),
  ];
  folder.faces[3].blocks = [
    createBlock('faceNote', { text: 'Face 4 · dos, visible chemise fermée' }),
    createBlock('pageTitle', { text: 'Salicorne' }),
    createBlock('sectionTitle', { text: 'Échos de Salicorne' }),
    createBlock('faceNote', { text: 'À cocher au départ définitif de la ville.' }),
    ...pack.data.echoes.slice(0, 3).map((e) => createBlock('echoLine', { echo: e.id })),
    createBlock('sectionTitle', { text: 'État de la ville' }),
    createBlock('faceNote', { text: 'Coché au fil des retours. Rien de coché : rien n\'a changé.' }),
    ...pack.data.echoes.slice(3).map((e) => createBlock('echoLine', { echo: e.id })),
    createBlock('sectionTitle', { text: 'Journal' }),
    createBlock('freeText', { placeholder: "Ce qui s'est passé à Salicorne…", lines: 3 }),
    createBlock('pocket', {
      sheetName: 'Feuille de quêtes · Salicorne',
      sheetText: 'Quêtes, repères du hub, sel béni et huile.',
      title: 'Pochette',
      text: 'Pendant la partie, la feuille de quêtes vit dans le rabat droit. Une fois le pack fini, glisse-la ici.',
    }),
  ];
  pack.folder = folder;

  pack.questFlap.faces[0].blocks = [
    createBlock('faceNote', { text: 'Feuille de quêtes de Salicorne. Les expéditions la consultent : garde-la à jour.' }),
    createBlock('counter', { resource: '', label: 'Jour du séjour', start: null, max: null }),
    createBlock('sectionTitle', { text: 'Quêtes ouvertes' }),
    ...pack.data.quests.map((q) => createBlock('checkbox', { ref: { kind: 'quest', id: q.id }, label: '', reminder: '' })),
    createBlock('sectionTitle', { text: 'Repères du hub' }),
    ...pack.data.landmarks.map((l) => createBlock('checkbox', { ref: { kind: 'landmark', id: l.id }, label: '', reminder: '' })),
    createBlock('sectionTitle', { text: 'Objets de la ville' }),
    createBlock('counter', { resource: 'sa-sel-beni', label: '', start: null, max: null }),
    createBlock('counter', { resource: 'sa-huile', label: '', start: null, max: null }),
  ];
  return pack;
}
