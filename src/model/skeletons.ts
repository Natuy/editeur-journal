/**
 * Skeletons: predefined sheets, with their components already placed and
 * sample texts that tell what to write. The author picks a day skeleton when
 * adding a day sheet; an event of a hub and the return of an expedition have
 * one each. They are declared here only; the tree's menu and the tests read
 * this list.
 */
import { newId } from './ids';
import { addEvent, addSheet, createBlock, createRoleSheet, createSheet } from './pack';
import { bold, keyword, testTag, text } from './richtext';
import type { Block, ChoiceOption, Effect, Landmark, Pack, RichText, Sheet, TemplateId, TrackData } from './types';

export type SkeletonId =
  | 'simpleDay'
  | 'combatDay'
  | 'longDay'
  | 'threeDays'
  | 'lastDay'
  | 'inquiryDay'
  | 'inquiryCluesDay'
  | 'dialogueDay'
  | 'journeyDay'
  | 'riddleDay'
  | 'emptySingle'
  | 'emptyDouble';

/** Headings of the menu, in order. */
export const SKELETON_GROUPS = ['Jours de base', 'Jours sans combat', 'Feuilles vides'] as const;

export interface DaySkeleton {
  id: SkeletonId;
  group: (typeof SKELETON_GROUPS)[number];
  /** The skeleton this one is a variant of: the menu shows it as a small button under it, not as an entry of its own. */
  variantOf?: SkeletonId;
  label: string;
  /** One line for the menu: what the sheet holds. */
  description: string;
  template: TemplateId;
  /** Number of days the sheet covers. */
  days: number;
  /** A track the skeleton declares in the pack data, so that its effects and its tiers can follow it. */
  track?: { name: string; boxes: number };
  /** Landmarks the skeleton declares, each with its box on the quest flap: the player needs somewhere to tick them. */
  landmarks?: string[];
  /** Blocks of each face, for the sheet's first day, the pack's defeat symbol (empty: no badge) and what the skeleton declares. */
  faces: (day: number, defeatSymbol: string, track: TrackData, landmarks: Landmark[]) => Block[][];
}

const header = (day: number, defeatSymbol: string) => createBlock('dayHeader', { day, defeatSymbol });
const step = (title: string, ...children: Block[]): Block => ({ ...createBlock('step', { title }), children });
const paragraph = (value: string) => createBlock('paragraph', { text: text(value) });
const turnHint = (value: string) => createBlock('turnHint', { text: text(value) });
const consequences = (title: string, ...items: string[]): Block => ({
  ...createBlock('consequences', { title }),
  children: [createBlock('list', { items: items.map((item) => ({ text: text(item), sub: [] })) })],
});
const dayEnd = (day: number): Block[] => [createBlock('endBanner', { title: `Fin du jour ${day}` }), createBlock('nightList')];
const choice = () =>
  createBlock('choice', {
    prompt: text('Choisis une seule action :'),
    options: [
      { label: '', text: text('Première option.') },
      { label: '', text: text('Deuxième option.') },
    ],
  });
const rich = (...parts: (string | RichText[number])[]): RichText => parts.flatMap((p) => (typeof p === 'string' ? text(p) : [p]));
const option = (label: string, value: RichText, ...effects: Effect[]): ChoiceOption => ({ label, text: value, ...(effects.length ? { effects } : {}) });
const choiceOf = (prompt: string, ...options: ChoiceOption[]) => createBlock('choice', { prompt: text(prompt), options });
const effect = (verb: Effect['verb'], kind: Effect['target']['kind'], id: string, quantity: string): Effect => ({ verb, target: { kind, id }, quantity, certainty: 'possible' });
const tick = (track: TrackData, quantity: string) => effect('gives', 'track', track.id, quantity);
const fatigue = (quantity: string) => effect('gives', 'resource', 'game:fatigue', quantity);
const sure = (e: Effect): Effect => ({ ...e, certainty: 'always' });
const onTest = (e: Effect, kind: 'testSuccess' | 'testFailure', stat: string, nd: number): Effect => ({ ...e, condition: { kind, stat, nd } });
const withEffects = (block: Block, ...effects: Effect[]): Block => ({ ...block, effects });
const landmarkTag = (l: Landmark) => keyword(l.name, { kind: 'landmark', id: l.id });
const LEADS = [
  { label: 'Première piste', what: 'ce que le héros fouille. ', stat: 'Force' },
  { label: 'Deuxième piste', what: 'qui il suit. ', stat: 'Agilité' },
  { label: 'Troisième piste', what: 'qui il interroge. ', stat: 'Esprit' },
];
/** The recto of an inquiry: the scene and three leads, `reward` telling what the success of each one gives. */
const inquiryRecto = (day: number, symbol: string, reward: (lead: number) => { text: RichText; effect: Effect }, ...after: Block[]): Block[] => [
  header(day, symbol),
  createBlock('pageTitle', { text: "Titre de l'enquête" }),
  step(
    'La scène',
    paragraph('Ce que le héros trouve en arrivant, et la question à laquelle il doit répondre.'),
    choiceOf(
      'Tu as le temps de suivre deux pistes :',
      ...LEADS.map(({ label, what, stat }, i) => {
        const won = reward(i);
        return option(label, rich(what, testTag(stat, 8), '. Réussite : coche ', ...won.text, '.'), onTest(won.effect, 'testSuccess', stat, 8));
      }),
    ),
    ...after,
  ),
  turnHint('Retourne la feuille une fois tes deux pistes suivies.'),
];
const tiers = (track: TrackData, header: string, ...rows: [range: string, effect: string][]) =>
  createBlock('tierTable', { value: track.id, label: '', header, tiers: rows.map(([range, value]) => ({ range, effect: text(value) })) });

export const DAY_SKELETONS: DaySkeleton[] = [
  {
    id: 'simpleDay',
    group: 'Jours de base',
    label: 'Jour simple',
    description: 'Simple page, 1 jour : un choix au recto, ses conséquences et la nuit au verso.',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du jour' }),
        step('Première étape', paragraph('Ce qui arrive au héros.'), choice()),
        turnHint('Retourne la feuille une fois ton choix fait.'),
      ],
      [consequences('Ce que tu ne savais pas', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …'), ...dayEnd(day)],
    ],
  },
  {
    id: 'combatDay',
    group: 'Jours de base',
    label: 'Jour avec combat',
    description: 'Simple page, 1 jour : une étape et un ennemi au recto, la suite du combat et la nuit au verso.',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du jour' }),
        step('La rencontre', paragraph("Ce qui mène au combat.")),
        createBlock('enemy'),
        turnHint('Retourne la feuille une fois le combat fini.'),
      ],
      [
        consequences('Après le combat', 'Si tu as gagné : …', 'Si tu as fui : …'),
        step('La suite', paragraph('Ce qui arrive après le combat.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'longDay',
    group: 'Jours de base',
    label: 'Grande journée',
    description: 'Double page, 1 jour : choix sur la face 1, étapes ouvertes sur les faces 2–3, conséquences et nuit sur la face 4.',
    template: 'double',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du jour' }),
        createBlock('illustration'),
        step('Première étape', paragraph('Ce qui arrive au héros.'), choice()),
        turnHint('Ouvre la double page une fois ton choix fait.'),
      ],
      [step('Deuxième étape', paragraph('Ce que découvre le héros.'))],
      [step('Troisième étape', paragraph('Ce que tente le héros.'), createBlock('resultTable')), turnHint('Retourne la feuille.')],
      [
        consequences('Ce que tu ne savais pas', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …'),
        step('Dernière étape', paragraph('Comment se termine la journée.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'threeDays',
    group: 'Jours de base',
    label: 'Trois jours en double page',
    description: 'Double page, 3 jours : un jour par face, un combat le troisième jour, ses conséquences et la nuit sur la face 4.',
    template: 'double',
    days: 3,
    faces: (day, symbol) => [
      [
        createBlock('pageTitle', { text: 'Titre des trois jours' }),
        createBlock('lede', { text: text('Ce qui attend le héros ces trois jours.') }),
        header(day, symbol),
        step('Première étape', paragraph('Ce qui arrive au héros.'), choice()),
        ...dayEnd(day),
      ],
      [
        header(day + 1, symbol),
        consequences('Hier', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …'),
        step('Deuxième étape', paragraph('Ce qui arrive au héros.')),
        ...dayEnd(day + 1),
      ],
      [header(day + 2, symbol), step('Troisième étape', paragraph("Ce qui mène au combat.")), createBlock('enemy'), turnHint('Retourne la feuille une fois le combat fini.')],
      [consequences('Après le combat', 'Si tu as gagné : …', 'Si tu as fui : …'), step('Quatrième étape', paragraph('Comment se termine la journée.')), ...dayEnd(day + 2)],
    ],
  },
  {
    id: 'lastDay',
    group: 'Jours de base',
    label: 'Dernier jour',
    description: 'Simple page, 1 jour : le combat final au recto, son issue et la fin du pack au verso, sans nuit.',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre du dernier jour' }),
        createBlock('illustration'),
        step('Le dernier pas', paragraph("Ce qui mène au combat final.")),
        createBlock('enemy', { name: 'Ennemi final', hp: 14 }),
        turnHint('Retourne la feuille une fois le combat fini.'),
      ],
      [
        consequences('Après le combat', 'Si tu as gagné : …', 'Si tu as fui : …'),
        step('Le dénouement', paragraph("Comment se termine l'aventure.")),
        createBlock('endBanner', { title: 'Fin du pack', instruction: 'Range les feuilles et ouvre la face 3 de la chemise.' }),
      ],
    ],
  },
  {
    id: 'inquiryDay',
    group: 'Jours sans combat',
    label: 'Enquête',
    description: 'Simple page, 1 jour : trois pistes, dont deux à suivre, au recto ; ce que les indices révèlent et la nuit au verso.',
    template: 'single',
    days: 1,
    track: { name: 'Indices', boxes: 2 },
    faces: (day, symbol, track) => [
      inquiryRecto(day, symbol, () => ({ text: text(`1 case ${track.name}`), effect: tick(track, '1') }), createBlock('track', { track: track.id, label: '' })),
      [
        {
          ...createBlock('consequences', { title: 'Ce que tu as compris' }),
          children: [
            tiers(track, 'Ce que tu en déduis', ['0', "Tu n'as rien de sûr : ce que cela coûte."], ['1', 'Tu devines une partie de la vérité.'], ['2', 'Tu comprends tout : ce que cela permet.']),
          ],
        },
        step('Et maintenant ?', paragraph('Ce que le héros fait de sa découverte.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'inquiryCluesDay',
    group: 'Jours sans combat',
    variantOf: 'inquiryDay',
    label: 'Indices distincts',
    description: 'Chaque indice est un repère, avec sa case sur le rabat quêtes, et ouvre sa propre déduction au verso.',
    template: 'single',
    days: 1,
    landmarks: ['Premier indice', 'Deuxième indice', 'Troisième indice'],
    faces: (day, symbol, _track, clues) => [
      inquiryRecto(day, symbol, (i) => ({ text: [landmarkTag(clues[i])], effect: effect('gives', 'landmark', clues[i].id, '') })),
      [
        withEffects(
          {
            ...createBlock('consequences', { title: 'Ce que tu as compris' }),
            children: [
              createBlock('list', {
                items: [
                  ...clues.map((clue) => rich('Si tu as ', landmarkTag(clue), ' : ce que cet indice révèle.')),
                  rich('Si tu as ', landmarkTag(clues[0]), ' et ', landmarkTag(clues[1]), " : ce qu'ils prouvent ensemble."),
                  text("Si tu n'as aucun indice : ce que cela coûte."),
                ].map((item) => ({ text: item, sub: [] })),
              }),
            ],
          },
          ...clues.map((clue) => effect('requires', 'landmark', clue.id, '')),
        ),
        step('Et maintenant ?', paragraph('Ce que le héros fait de sa découverte.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'dialogueDay',
    group: 'Jours sans combat',
    label: 'Dialogue',
    description: "Simple page, 1 jour : un personnage à convaincre et trois façons de lui parler au recto ; sa réaction et la nuit au verso.",
    template: 'single',
    days: 1,
    track: { name: 'Confiance', boxes: 3 },
    faces: (day, symbol, track) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: 'Titre de la rencontre' }),
        createBlock('illustration'),
        step('Le personnage', paragraph("Qui il est, ce qu'il veut, et ce qu'il cache.")),
        step(
          'La conversation',
          choiceOf(
            'Essaie deux façons de lui parler :',
            option('Le convaincre', rich('ce que dit le héros. ', testTag('Esprit', 8), `. Réussite : coche 2 cases ${track.name}.`), onTest(tick(track, '2'), 'testSuccess', 'Esprit', 8)),
            option('Lui rendre service', text(`ce qu'il demande. Prends +2 fatigue et coche 1 case ${track.name}.`), sure(fatigue('2')), sure(tick(track, '1'))),
            option('Le brusquer', rich('ce que risque le héros. ', testTag('Force', 8), `. Réussite : coche 1 case ${track.name}.`), onTest(tick(track, '1'), 'testSuccess', 'Force', 8)),
          ),
          createBlock('track', { track: track.id, label: '' }),
        ),
        turnHint('Retourne la feuille une fois la conversation finie.'),
      ],
      [
        {
          ...createBlock('consequences', { title: 'Sa réaction' }),
          children: [
            tiers(track, 'Ce que fait le personnage', ['0', 'Il se ferme : ce que le héros perd.'], ['1 à 2', 'Il parle à demi-mot : ce que le héros apprend.'], ['3', "Il se confie : ce qu'il donne au héros."]),
          ],
        },
        step('Le départ', paragraph('Comment ils se quittent, et ce que cela change.')),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'journeyDay',
    group: 'Jours sans combat',
    label: 'Voyage',
    description: "Double page, 1 jour : le choix de la route sur la face 1, une route par face sur les faces 2–3, l'arrivée et la nuit sur la face 4.",
    template: 'double',
    days: 1,
    faces: (day, symbol) => {
      const route = (title: string, stat: string) => [
        withEffects(
          step(
            title,
            paragraph('Ce que le héros traverse.'),
            createBlock('paragraph', { text: rich(testTag(stat, 8), '. Échec : +2 fatigue.') }),
            createBlock('resultTable', {
              rows: [
                { range: '1–2', text: text('Une mauvaise rencontre.') },
                { range: '3–4', text: text('Rien à signaler.') },
                { range: '5–6', text: text('Une bonne surprise.') },
              ],
            }),
          ),
          onTest(fatigue('2'), 'testFailure', stat, 8),
        ),
        turnHint("Ne lis pas l'autre route. Retourne la feuille."),
      ];
      return [
        [
          header(day, symbol),
          createBlock('pageTitle', { text: 'Titre du voyage' }),
          createBlock('illustration'),
          step(
            'Le départ',
            paragraph('Où va le héros, et pourquoi il doit partir.'),
            choiceOf(
              'Choisis ta route :',
              option('Première route', text("ce qu'on en dit. Lis seulement la face 2.")),
              option('Deuxième route', text("ce qu'on en dit. Lis seulement la face 3.")),
            ),
          ),
          turnHint('Ouvre la double page une fois ta route choisie.'),
        ],
        route('La première route', 'Force'),
        route('La deuxième route', 'Agilité'),
        [
          consequences("À l'arrivée", 'Si tu as pris la première route : …', 'Si tu as pris la deuxième route : …'),
          step("L'arrivée", paragraph('Ce que le héros découvre au bout du chemin.')),
          ...dayEnd(day),
        ],
      ];
    },
  },
  {
    id: 'riddleDay',
    group: 'Jours sans combat',
    label: 'Énigme',
    description: 'Simple page, 1 jour : un mécanisme, un indice payant et trois réponses au recto ; la conséquence de chaque réponse et la nuit au verso.',
    template: 'single',
    days: 1,
    faces: (day, symbol) => [
      [
        header(day, symbol),
        createBlock('pageTitle', { text: "Titre de l'énigme" }),
        createBlock('illustration'),
        step('Le mécanisme', paragraph("Ce que le héros observe : tout ce qu'il faut pour trouver la réponse.")),
        withEffects(step('Un indice ?', paragraph("Tu hésites ? Prends +1 fatigue, puis lis la suite : ce qui met sur la voie, sans donner la réponse.")), fatigue('1')),
        step(
          'Ta réponse',
          choiceOf(
            'Coche une seule réponse, sans retourner la feuille :',
            option('', text('Première réponse.')),
            option('', text('Deuxième réponse.')),
            option('', text('Troisième réponse.')),
          ),
        ),
        turnHint('Retourne la feuille une fois ta réponse cochée.'),
      ],
      [
        withEffects(
          {
            ...createBlock('consequences', { title: 'Ce que fait le mécanisme' }),
            children: [
              createBlock('list', {
                items: [
                  { text: rich(bold('Première réponse'), " : la bonne. Ce que le héros obtient."), sub: [] },
                  { text: rich(bold('Deuxième réponse'), ' : perds 2 PV. Comment le héros passe quand même.'), sub: [] },
                  { text: rich(bold('Troisième réponse'), ' : prends +2 fatigue. Comment le héros passe quand même.'), sub: [] },
                ],
              }),
            ],
          },
          effect('consumes', 'resource', 'game:pv', '2'),
          fatigue('2'),
        ),
        step("De l'autre côté", paragraph("Ce que l'énigme gardait.")),
        ...dayEnd(day),
      ],
    ],
  },
  {
    id: 'emptySingle',
    group: 'Feuilles vides',
    label: 'Feuille simple vide',
    description: 'Simple page, 1 jour, sans composant.',
    template: 'single',
    days: 1,
    faces: () => [[], []],
  },
  {
    id: 'emptyDouble',
    group: 'Feuilles vides',
    label: 'Feuille double vide',
    description: 'Double page, 1 jour, sans composant.',
    template: 'double',
    days: 1,
    faces: () => [[], [], [], []],
  },
];

export function daySkeleton(id: SkeletonId): DaySkeleton {
  const skeleton = DAY_SKELETONS.find((s) => s.id === id);
  if (!skeleton) throw new Error(`Unknown day skeleton: ${id}`);
  return skeleton;
}

/** A name no other element has: « Confiance », then « Confiance 2 ». */
function freeName(taken: { name: string }[], name: string): string {
  let free = name;
  for (let n = 2; taken.some((t) => t.name === free); n++) free = `${name} ${n}`;
  return free;
}

/** The quest flap with a titled group of boxes, one per landmark, after what it holds. */
const withBoxes = (flap: Sheet, title: string, landmarks: Landmark[]): Sheet => ({
  ...flap,
  faces: flap.faces.map((face, i) =>
    i === 0
      ? { ...face, blocks: [...face.blocks, createBlock('sectionTitle', { text: title }), ...landmarks.map((l) => createBlock('checkbox', { ref: { kind: 'landmark', id: l.id }, label: '' }))] }
      : face,
  ),
});

/** Adds a day sheet from a skeleton, its days following the pack's last day, with the track or the landmarks it declares. */
export function addSkeletonSheet(pack: Pack, id: SkeletonId): { pack: Pack; sheet: Sheet } {
  const skeleton = daySkeleton(id);
  const lastDay = Math.max(0, ...pack.sheets.filter((s) => s.role === 'day').flatMap((s) => s.days));
  const first = lastDay + 1;
  const days = Array.from({ length: skeleton.days }, (_, i) => first + i);
  const sheet = createSheet(skeleton.template, 'day', days);
  const track: TrackData = { id: newId(), name: freeName(pack.data.tracks, skeleton.track?.name ?? ''), boxes: skeleton.track?.boxes ?? 1, countdown: false };
  const landmarks: Landmark[] = (skeleton.landmarks ?? []).map((name) => ({ id: newId(), name: freeName(pack.data.landmarks, name), reminder: '', removable: false }));
  // The pack's first defeat encart; none declared yet: no badge, rather than one that points nowhere.
  fill(sheet, skeleton.faces(first, pack.data.defeats[0]?.symbol ?? '', track, landmarks));
  const data = {
    ...pack.data,
    tracks: skeleton.track ? [...pack.data.tracks, track] : pack.data.tracks,
    landmarks: [...pack.data.landmarks, ...landmarks],
  };
  const questFlap = landmarks.length ? withBoxes(pack.questFlap, `Indices du jour ${first}`, landmarks) : pack.questFlap;
  return { pack: addSheet({ ...pack, data, questFlap }, sheet), sheet };
}

const fill = (sheet: Sheet, faces: Block[][]) => sheet.faces.forEach((face, i) => (face.blocks = faces[i] ?? []));

/** A new dated event of a hub (see addEvent), its sheet filled: what happens that day, and what came of it the next morning. */
export function addEventSkeleton(pack: Pack): { pack: Pack; sheet: Sheet } {
  const { pack: next, sheet } = addEvent(pack);
  const event = next.data.events.find((e) => e.id === sheet.item)!;
  fill(sheet, [
    [
      header(event.day, pack.data.defeats[0]?.symbol ?? ''),
      createBlock('pageTitle', { text: event.name }),
      step('Ce qui arrive', paragraph("Ce qui se passe en ville ce jour-là, avant la première visite."), choice()),
      turnHint('Retourne cette feuille demain matin.'),
    ],
    [consequences('Le lendemain matin', 'Si tu as choisi la première option : …', 'Si tu as choisi la deuxième option : …')],
  ]);
  return { pack: next, sheet };
}

/** The return of an expedition to its hub: two days in town, the arrival, what the echoes changed, two nights, the departure. */
export function addReturnSkeleton(pack: Pack): { pack: Pack; sheet: Sheet } {
  const sheet = createRoleSheet(pack, 'return', 'double');
  const night = (title: string): Block[] => [createBlock('endBanner', { title }), createBlock('nightList')];
  // The day header of a return gives the days spent in town. Its badge would point to an encart of the hub: left to the author.
  fill(sheet, [
    [
      header(2, ''),
      createBlock('pageTitle', { text: 'Titre du retour' }),
      step("L'arrivée", paragraph('Comment la ville accueille le héros.'), paragraph('Au dos de la chemise de la ville, coche ce que cette expédition a changé.')),
      turnHint('Tu as 2 jours en ville. Ouvre la double page.'),
    ],
    [
      step(
        "Ce qu'on dit de toi",
        paragraph('En ville, le verso de chaque lieu dit ce que tes échos ont changé.'),
        createBlock('list', { items: ['Si tu as (un écho de cette expédition) : …', 'Où le héros touche sa récompense.'].map((item) => ({ text: text(item), sub: [] })) }),
      ),
      ...night('Première nuit en ville'),
    ],
    night('Deuxième nuit en ville'),
    [step('Le départ', paragraph('Les expéditions encore ouvertes, et comment repartir.'))],
  ]);
  return { pack: addSheet(pack, sheet), sheet };
}
