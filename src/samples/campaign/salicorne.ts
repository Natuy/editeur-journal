/**
 * Example hub of the campaign: « Salicorne, la cité du sel », as in
 * docs/prototype/campagne.html. Lot 7 reproduces its tree (reference sheet,
 * locations, dated events) and its chemise; the arrival keeps the renvois to
 * the echoes of Creuxval (lot 6). The content of the locations, the index,
 * the calendar and the departure come with the components of lot 8.
 */
import { createBlock, createFolder, createPack, createSheet } from '../../model/pack';
import { bold, crossEchoRef, rich, text } from '../../model/richtext';
import type { Block, HubEvent, Location, Pack, Sheet } from '../../model/types';

/** Id of « Le chant sous Creuxval » (its pack.json) and of its echoes. */
export const CREUXVAL = { id: 'creuxval', title: 'Le chant sous Creuxval', joris: 'ec00t', village: 'ec00v' } as const;

/** Map of the city, used on the cover and on the reference sheet. */
export const MAP_IMAGE = 'images/salicorne-carte.svg';
const MAP_ALT = "Carte de Salicorne : le fleuve, le port, le marché, l'auberge, le Prieuré, la caserne, les Vasières et la maison Varlet";

const step = (title: string, children: Block[], effects: Block['effects'] = []): Block => ({ ...createBlock('step', { title }), children, effects });

const LOCATIONS: [number, string, string][] = [
  [1, 'sa-l1', 'Le port aux sauniers'],
  [2, 'sa-l2', 'Le marché du sel'],
  [3, 'sa-l3', "L'auberge de la Lanterne verte"],
  [4, 'sa-l4', 'Le Prieuré des Lanternes'],
  [5, 'sa-l5', 'La caserne du Guet'],
  [6, 'sa-l6', 'Les Vasières, le quartier bas'],
  [7, 'sa-l7', 'La maison Varlet'],
];

const EVENTS: HubEvent[] = [
  { id: 'sa-ea', day: 1, code: 'A', name: "L'arrivée", summary: 'Une seule visite ce jour-là' },
  { id: 'sa-e1', day: 2, code: 'E1', name: 'Le convoi vide', summary: "Débloque l'expédition 1" },
  { id: 'sa-e2', day: 4, code: 'E2', name: 'La nuit sans lanternes', summary: "Débloque la maison Varlet et l'expédition 2" },
  { id: 'sa-e3', day: 5, code: 'E3', name: 'La foire au sel', summary: 'Prix −1 or au marché ce jour-là' },
  { id: 'sa-e4', day: 6, code: 'E4', name: 'Le départ', summary: 'Une visite le matin, puis la face 3 de la chemise' },
];

/** The arrival: the event of day 1, whose renvois point to Creuxval's echoes. */
function arrivalSheet(): Sheet {
  const sheet: Sheet = { ...createSheet('single', 'event', [1]), item: 'sa-ea' };
  sheet.faces[0].blocks = [
    createBlock('dayHeader', { day: 1, subtitle: '', environment: '', defeatSymbol: '●' }),
    createBlock('pageTitle', { text: 'La porte du Sel' }),
    step(
      'Le péage',
      [
        createBlock('paragraph', {
          text: text(
            "Le colporteur te laisse à la porte du Sel, où un garde fait payer le péage : 1 or. Au-delà, des ruelles sur pilotis, et une lanterne allumée tous les dix pas, même en plein jour.",
          ),
        }),
        createBlock('list', {
          items: [
            {
              text: rich('Si tu as ', crossEchoRef('Creuxval', 'méfiant', CREUXVAL.title, CREUXVAL.id, CREUXVAL.village), ', le garde a entendu parler de toi : 2 or de péage.'),
              sub: [],
            },
            {
              text: rich(
                'Si tu as ',
                crossEchoRef('Joris', 'abandonné', CREUXVAL.title, CREUXVAL.id, CREUXVAL.joris),
                ", une lettre de Bertille t'attend au péage. Elle ne contient qu'une ligne : « Il est mort en t'attendant. » Garde-la dans tes notes.",
              ),
              sub: [],
            },
          ],
        }),
      ],
      [
        { verb: 'consumes', target: { kind: 'resource', id: 'game:or' }, quantity: '1 à 2', certainty: 'always' },
        { verb: 'requires', target: { kind: 'echo', id: CREUXVAL.village, outcome: 'méfiant', pack: CREUXVAL.id }, quantity: '', certainty: 'possible' },
        { verb: 'requires', target: { kind: 'echo', id: CREUXVAL.joris, outcome: 'abandonné', pack: CREUXVAL.id }, quantity: '', certainty: 'possible' },
      ],
    ),
    createBlock('turnHint', { text: text("Tu as le temps d'une seule visite aujourd'hui. Ouvre la carte. Retourne cette feuille demain matin.") }),
  ];
  sheet.faces[1].blocks = [
    {
      ...createBlock('consequences', { title: 'Au réveil' }),
      children: [
        createBlock('paragraph', {
          text: text(
            "Si tu as dormi à l'auberge, Hortense t'apprend qu'une barge est attendue ce matin au port. Si tu as dormi au Prieuré, Mère Aubeline te demande de revenir la voir : « J'aurai peut-être besoin de bras. »",
          ),
        }),
      ],
    },
  ];
  return sheet;
}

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
  sheet.faces[3].blocks = [createBlock('pageTitle', { text: 'Le calendrier' })];
  return sheet;
}

function locationSheet(id: string, name: string): Sheet {
  const sheet: Sheet = { ...createSheet('single', 'location'), item: id };
  sheet.faces[0].blocks = [createBlock('pageTitle', { text: name })];
  sheet.faces[1].blocks = [createBlock('pageTitle', { text: name })];
  return sheet;
}

function eventSheet(event: HubEvent, title: string): Sheet {
  const sheet: Sheet = { ...createSheet('single', 'event', [event.day]), item: event.id };
  sheet.faces[0].blocks = [createBlock('dayHeader', { day: event.day, subtitle: '', environment: '', defeatSymbol: '●' }), createBlock('pageTitle', { text: title })];
  return sheet;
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
  pack.firstStepNumber = 12;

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
        text('On t\'a détroussé dans la boue. Perds la moitié de ton or et un objet de ton choix noté sur ta fiche.'),
        text('Tu te réveilles au Prieuré le lendemain, avec la moitié de tes PV max.'),
      ],
    },
    {
      id: 'sa-def-retour',
      symbol: '■',
      title: "Pendant un retour d'expédition",
      text: [text('Applique l\'encart ● et écris « Salicorne : épuisé » dans tes notes : ton prochain départ en expédition se fait avec 4 de fatigue.')],
    },
  ];
  pack.data.landmarks = [{ id: 'sa-contact-port', name: 'Contact au port', reminder: 'Passeur gratuit, +2 en orientation (Gué-Noir).', removable: false }];
  pack.data.resources = [
    { id: 'sa-sel-beni', name: 'Sel béni (poignées)', start: 0, resale: '', object: false, shared: true },
    { id: 'sa-huile', name: 'Huile de lanterne', start: 0, resale: '', object: false, shared: false },
  ];
  pack.data.echoes = [
    { id: 'sa-guilde', subject: 'La Guilde des Sauniers', outcomes: ['alliée', 'neutre', 'hostile'] },
    { id: 'sa-guet', subject: 'Le Guet', outcomes: ['estime', 'neutre', 'méfiance'] },
    { id: 'sa-quartier', subject: 'Le quartier bas', outcomes: ['ami', 'inconnu'] },
  ];
  pack.data.locations = LOCATIONS.map(
    ([number, id, name]): Location => ({
      id,
      number,
      name,
      defeatSymbol: number === 6 ? '◆' : '●',
      lockKind: number === 7 ? 'event' : '',
      lockDay: 1,
      lockEvent: number === 7 ? 'sa-e2' : '',
    }),
  );
  pack.data.events = EVENTS.map((e) => ({ ...e }));
  pack.data.hubStates = [
    { id: 'sa-convois', subject: 'Convois du sel', outcomes: ['coupés', 'sécurisés'], start: 'coupés' },
    { id: 'sa-otages', subject: 'Otages du Gué-Noir', outcomes: ['retenus', 'libérés', 'perdus'], start: 'retenus' },
    { id: 'sa-lanternes', subject: 'Lanternes du quartier bas', outcomes: ['éteintes', 'rallumées'], start: '' },
    { id: 'sa-crypte', subject: 'Crypte des Varlet', outcomes: ['menaçante', 'scellée', 'purifiée', 'ouverte'], start: 'menaçante' },
    { id: 'sa-prix', subject: 'Prix au marché', outcomes: ['normaux', '+1 or'], start: 'normaux' },
  ];
  pack.data.expeditions = [
    { id: 'sa-x1', pack: 'gue-noir', title: 'Les otages du Gué-Noir', day: 2, reward: '3 or par otage ramené, et la prime de 10 or du Guet' },
    { id: 'sa-x2', pack: 'varlet', title: 'La crypte des Varlet', day: 4, reward: '15 or si Bastien est sauvé' },
  ];

  const titles: Record<string, string> = { 'sa-e1': 'Le convoi vide', 'sa-e2': 'La nuit sans lanternes', 'sa-e3': 'La foire au sel', 'sa-e4': 'Le départ' };
  pack.sheets = [
    mapSheet(),
    arrivalSheet(),
    ...LOCATIONS.map(([, id, name]) => locationSheet(id, name)),
    ...EVENTS.filter((e) => e.day > 1).map((e) => eventSheet(e, titles[e.id])),
  ];

  // Chemise de hub (prototype: Chemise de Salicorne).
  const folder = createFolder('hub');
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
  folder.faces[2].blocks = [
    createBlock('faceNote', { text: "Face 3 · s'ouvre au jour 6, après l'événement « Le départ »" }),
    createBlock('pageTitle', { text: 'Le départ' }),
  ];
  folder.faces[3].blocks = [
    createBlock('faceNote', { text: 'Face 4 · dos, visible chemise fermée' }),
    createBlock('pageTitle', { text: 'Salicorne' }),
    createBlock('sectionTitle', { text: 'Échos de Salicorne' }),
    createBlock('faceNote', { text: 'À cocher au départ définitif de la ville.' }),
    ...pack.data.echoes.map((e) => createBlock('echoLine', { echo: e.id, state: '' })),
    createBlock('sectionTitle', { text: 'État de la ville' }),
    createBlock('faceNote', { text: 'Coché au fil des retours.' }),
    ...pack.data.hubStates.map((h) => createBlock('echoLine', { echo: '', state: h.id })),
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
    createBlock('sectionTitle', { text: 'Repères du hub' }),
    createBlock('checkbox', { ref: { kind: 'landmark', id: 'sa-contact-port' }, label: '', reminder: '' }),
    createBlock('sectionTitle', { text: 'Objets de la ville' }),
    createBlock('counter', { resource: 'sa-sel-beni', label: '', start: null, max: null }),
    createBlock('counter', { resource: 'sa-huile', label: '', start: null, max: null }),
  ];
  return pack;
}
