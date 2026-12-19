/**
 * Example hub of the campaign: « Salicorne, la cité du sel », reduced to
 * what lot 6 needs — the pack sheet, its data and the arrival (prototype,
 * Feuille A · L'arrivée), whose renvois point to the echoes of Creuxval.
 * Its locations, events and departure come with lots 7 and 8.
 */
import { createBlock, createFolder, createPack, createSheet } from '../../model/pack';
import { crossEchoRef, rich, text } from '../../model/richtext';
import type { Block, Pack } from '../../model/types';

/** Id of « Le chant sous Creuxval » (its pack.json) and of its echoes. */
export const CREUXVAL = { id: 'creuxval', title: 'Le chant sous Creuxval', joris: 'ec00t', village: 'ec00v' } as const;

const step = (title: string, children: Block[], effects: Block['effects'] = []): Block => ({ ...createBlock('step', { title }), children, effects });

export function salicornePack(): Pack {
  const pack = createPack();
  pack.id = 'salicorne';
  pack.number = 2;
  pack.title = 'Salicorne, la cité du sel';
  pack.shortTitle = 'Salicorne';
  pack.synopsis =
    "La route de Creuxval t'a mené jusqu'aux marais. Ici, le sel vaut plus que l'argent, les lanternes ne s'éteignent jamais et personne ne sort après la troisième cloche. Mais depuis une semaine, les convois n'arrivent plus et, dans le quartier bas, les morts ont recommencé à marcher.";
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

  // Feuille A · L'arrivée (jour 1).
  const arrival = createSheet('single', 'day', [1]);
  arrival.faces[0].blocks = [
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
  arrival.faces[1].blocks = [
    { ...createBlock('consequences', { title: 'Au réveil' }), children: [
      createBlock('paragraph', {
        text: text(
          "Si tu as dormi à l'auberge, Hortense t'apprend qu'une barge est attendue ce matin au port. Si tu as dormi au Prieuré, Mère Aubeline te demande de revenir la voir : « J'aurai peut-être besoin de bras. »",
        ),
      }),
    ] },
    createBlock('endBanner', { title: 'Nuit du jour 1', instruction: 'Coche ce que tu fais' }),
  ];
  pack.sheets = [arrival];

  const folder = createFolder();
  folder.faces[0].blocks = folder.faces[0].blocks.map((b) => (b.type === 'faceNote' ? b : b.type === 'pageTitle' ? { ...b, params: { text: pack.title } } : b)) as Block[];
  folder.faces[1].blocks = [
    createBlock('faceNote', { text: 'Face 2 · revers de la couverture' }),
    createBlock('pageTitle', { text: 'Si tu tombes' }),
    createBlock('lede', { text: text("Le titre de chaque jour et de chaque lieu indique l'encart à lire si tes PV tombent à 0.") }),
    createBlock('defeatBox', { defeat: 'sa-def-ville' }),
  ];
  folder.faces[3].blocks = [
    createBlock('faceNote', { text: 'Face 4 · dos, visible chemise fermée' }),
    createBlock('pageTitle', { text: 'Salicorne' }),
    createBlock('sectionTitle', { text: 'Journal' }),
    createBlock('freeText', { placeholder: "Ce qui s'est passé à Salicorne…", lines: 3 }),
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
