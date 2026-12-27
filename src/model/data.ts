/**
 * Pack data (données du pack): declared once, referred to by components.
 * Field schemas for the data panel, lookups and labels.
 */
import type { Field } from './catalog';
import { otherPack, type CampaignIndex } from './campaign';
import { DEFEAT_SYMBOLS, type DataRef, type Effect, type EffectTargetKind, type Location, type Pack, type PackData, type PackType, type PlayerElement } from './types';
import { newId } from './ids';
import { defaultPlayer, elementChoices, findElement, menuName, sheetElements, simpleElements, startValue, whoOf } from './player';
import { defaultUniverse } from './universe';

export function emptyData(): PackData {
  return {
    universe: defaultUniverse(),
    player: defaultPlayer(),
    landmarks: [],
    quests: [],
    tracks: [],
    resources: [],
    environments: [],
    defeats: [],
    echoes: [],
    locations: [],
    events: [],
    enemies: [],
    expeditions: [],
  };
}

/** Sections of the pack's own data: the universe and the player elements belong to the game. */
export type DataKind = Exclude<keyof PackData, 'player' | 'universe'>;

export interface DataSection {
  kind: DataKind;
  label: string;
  itemLabel: string;
  /** Types of pack the section is shown for; all when absent (a section with items is always shown). */
  types?: PackType[];
  fields: Field[];
  newItem: () => object;
}

/** Sections of the data panel, in the order of the cahier des charges. */
export const DATA_SECTIONS: DataSection[] = [
  {
    kind: 'landmarks',
    label: 'Repères',
    itemLabel: 'Repère',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'text', key: 'reminder', label: "Rappel d'effet (facultatif)", refs: true },
      { kind: 'boolean', key: 'removable', label: 'Peut être décoché' },
    ],
    newItem: () => ({ id: newId(), name: 'Nouveau repère', reminder: '', removable: false }),
  },
  {
    kind: 'quests',
    label: 'Quêtes',
    itemLabel: 'Quête',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'boolean', key: 'main', label: 'Quête principale' },
      {
        kind: 'list',
        key: 'steps',
        label: 'Étapes',
        itemLabel: 'Étape',
        fields: [{ kind: 'text', key: 'name', label: 'Nom' }],
        newItem: () => ({ id: newId(), name: 'Étape' }),
      },
    ],
    newItem: () => ({ id: newId(), name: 'Nouvelle quête', main: false, steps: [] }),
  },
  {
    kind: 'tracks',
    label: 'Pistes',
    itemLabel: 'Piste',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'boolean', key: 'perDay', label: 'Une case par jour du pack, numérotée' },
      { kind: 'number', key: 'boxes', label: 'Nombre de cases', min: 1, max: 40, when: (v) => !v.perDay },
      { kind: 'boolean', key: 'countdown', label: 'Compte à rebours' },
    ],
    newItem: () => ({ id: newId(), name: 'Nouvelle piste', boxes: 5, countdown: false, perDay: false }),
  },
  {
    kind: 'resources',
    label: 'Ressources et objets du pack',
    itemLabel: 'Ressource',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'number', key: 'start', label: 'Quantité de départ', min: 0 },
      { kind: 'text', key: 'resale', label: 'Prix de revente (facultatif)', placeholder: '3 or' },
      { kind: 'boolean', key: 'object', label: 'Objet (rangé avec les objets sur la carte des étapes)' },
      { kind: 'boolean', key: 'shared', label: 'Partagée avec les expéditions (leur rabat quêtes peut la montrer)' },
    ],
    newItem: () => ({ id: newId(), name: 'Nouvelle ressource', start: 0, resale: '', object: false, shared: false }),
  },
  {
    kind: 'environments',
    label: 'Environnements',
    itemLabel: 'Environnement',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'text', key: 'icon', label: 'Icône', placeholder: '◐' },
      { kind: 'text', key: 'rule', label: 'Règle', multiline: true, refs: true },
    ],
    newItem: () => ({ id: newId(), name: 'Nouvel environnement', icon: '', rule: '' }),
  },
  {
    kind: 'defeats',
    label: 'Encarts de défaite',
    itemLabel: 'Encart',
    fields: [
      { kind: 'text', key: 'symbol', label: 'Symbole (dans la liste ou saisi)', suggestions: [...DEFEAT_SYMBOLS] },
      { kind: 'text', key: 'title', label: 'Titre' },
      { kind: 'richlist', key: 'text', label: 'Texte', itemLabel: 'Paragraphe' },
    ],
    newItem: () => ({ id: newId(), symbol: '●', title: 'Nouvel encart', text: [] }),
  },
  {
    kind: 'echoes',
    label: 'Échos',
    itemLabel: 'Écho',
    fields: [
      { kind: 'text', key: 'subject', label: 'Sujet' },
      { kind: 'textlist', key: 'outcomes', label: 'Issues', itemLabel: 'Issue' },
    ],
    newItem: () => ({ id: newId(), subject: 'Nouvel écho', outcomes: [] }),
  },
  {
    kind: 'locations',
    label: 'Lieux',
    itemLabel: 'Lieu',
    types: ['hub'],
    fields: [
      { kind: 'number', key: 'number', label: 'Numéro', min: 0, max: 99 },
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'text', key: 'shortName', label: "Nom court dans l'index (facultatif)", placeholder: 'Les Vasières' },
      { kind: 'text', key: 'defeatSymbol', label: 'Symbole de défaite', suggestions: [...DEFEAT_SYMBOLS] },
      {
        kind: 'select',
        key: 'lockKind',
        label: "Condition d'accès",
        options: [
          { value: '', label: 'Aucune : ouvert dès le début' },
          { value: 'day', label: 'Dès un jour' },
          { value: 'event', label: 'Après un événement' },
        ],
      },
      { kind: 'number', key: 'lockDay', label: 'Dès le jour', min: 1, max: 99, when: (v) => v.lockKind === 'day' },
      { kind: 'data', key: 'lockEvent', label: 'Après l’événement', source: 'events', none: 'Choisir un événement', when: (v) => v.lockKind === 'event' },
    ],
    newItem: () => ({ id: newId(), number: 1, name: 'Nouveau lieu', shortName: '', defeatSymbol: '●', lockKind: '', lockDay: 1, lockEvent: '' }),
  },
  {
    kind: 'events',
    label: 'Événements datés',
    itemLabel: 'Événement',
    types: ['hub'],
    fields: [
      { kind: 'number', key: 'day', label: 'Jour', min: 1, max: 99 },
      { kind: 'text', key: 'code', label: 'Code de la feuille', placeholder: 'E1' },
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'text', key: 'summary', label: 'Effet résumé (calendrier)', placeholder: "Débloque l'expédition 1" },
    ],
    newItem: () => ({ id: newId(), day: 1, code: '', name: 'Nouvel événement', summary: '' }),
  },
  {
    kind: 'expeditions',
    label: 'Expéditions liées (hub)',
    itemLabel: 'Expédition',
    types: ['hub'],
    fields: [
      { kind: 'data', key: 'pack', label: 'Pack de l’expédition', source: 'packs', none: 'Choisir un pack de la campagne' },
      { kind: 'number', key: 'day', label: 'Débloquée le jour', min: 1, max: 99 },
      { kind: 'text', key: 'reward', label: 'Récompense affichée', placeholder: '10 or de prime au Guet' },
    ],
    newItem: () => ({ id: newId(), pack: '', title: '', day: 1, reward: '' }),
  },
  {
    kind: 'enemies',
    label: 'Ennemis',
    itemLabel: 'Ennemi',
    fields: [
      { kind: 'text', key: 'name', label: 'Nom' },
      { kind: 'number', key: 'hp', label: 'PV', min: 1, max: 60 },
      { kind: 'richlist', key: 'preparation', label: 'Lignes de préparation (facultatives)', itemLabel: 'Ligne' },
      { kind: 'richtext', key: 'attack', label: 'Ton attaque : seuil, dégâts et variantes' },
      { kind: 'text', key: 'intentDie', label: "Dé d'intention", placeholder: '1d6' },
      { kind: 'text', key: 'intentNote', label: 'Après « Son intention »', placeholder: 'à lancer après ton action' },
      {
        kind: 'list',
        key: 'intents',
        label: "Table d'intention",
        itemLabel: 'Ligne',
        fields: [
          { kind: 'text', key: 'range', label: 'Plage ou état', placeholder: '1–2, Rage…' },
          { kind: 'richtext', key: 'text', label: 'Effet' },
        ],
        newItem: () => ({ range: '', text: [] }),
      },
    ],
    newItem: () => ({ id: newId(), name: 'Nouvel ennemi', hp: 6, preparation: [], attack: [], intentDie: '1d6', intentNote: 'à lancer après ton action', intents: [] }),
  },
];

/** Label of a location's access condition: « dès le jour 4 », « après E2 »; empty when it is open. */
export function lockLabel(data: PackData, location: Pick<Location, 'lockKind' | 'lockDay' | 'lockEvent'>): string {
  if (location.lockKind === 'day') return `dès le jour ${location.lockDay}`;
  if (location.lockKind === 'event') {
    const event = data.events.find((e) => e.id === location.lockEvent);
    return `après ${event?.code.trim() || event?.name || '?'}`;
  }
  return '';
}

const holdsNumber = (v: Record<string, unknown>) => v.kind === 'value' || v.kind === 'gauge' || v.kind === 'boxes';

/** Fields of a player element, by kind: the « Éléments du joueur » panel. */
export const PLAYER_FIELDS: Field[] = [
  {
    kind: 'select',
    key: 'kind',
    label: 'Type',
    options: [
      { value: 'value', label: 'Valeur : un nombre' },
      { value: 'gauge', label: 'Jauge : un nombre avec un maximum et des règles' },
      { value: 'boxes', label: 'Bloc de cases' },
      { value: 'check', label: 'Case : oui ou non' },
    ],
    when: (v) => v.kind !== 'group' && v.kind !== 'slot',
  },
  { kind: 'text', key: 'name', label: 'Nom' },
  { kind: 'data', key: 'group', label: 'On y inscrit', source: 'playerGroups', none: 'Un nom libre', when: (v) => v.kind === 'slot' },
  { kind: 'number', key: 'boxes', label: 'Nombre de cases', min: 1, max: 40, when: (v) => v.kind === 'boxes' },
  { kind: 'number', key: 'start', label: 'Cases cochées au départ', min: 0, max: 40, when: (v) => v.kind === 'boxes' },
  {
    kind: 'select',
    key: 'counts',
    label: 'Ce qui compte',
    options: [
      { value: 'ticked', label: 'Les cases cochées (on coche pour gagner)' },
      { value: 'free', label: 'Les cases libres (on coche pour perdre)' },
    ],
    when: (v) => v.kind === 'boxes',
  },
  { kind: 'number', key: 'start', label: 'Valeur de départ', min: 0, max: 999, when: (v) => v.kind === 'value' || v.kind === 'gauge' },
  { kind: 'number', key: 'start', label: 'Cochée au départ (1 : oui, 0 : non)', min: 0, max: 1, when: (v) => v.kind === 'check' },
  { kind: 'data', key: 'maxOf', label: 'Maximum donné par', source: 'playerValues', none: 'Un nombre fixe', when: (v) => v.kind === 'gauge' },
  { kind: 'optnumber', key: 'max', label: 'Maximum (vide : aucun)', min: 1, max: 999, when: (v) => v.kind === 'value' || (v.kind === 'gauge' && !v.maxOf) },
  {
    kind: 'select',
    key: 'atZero',
    label: 'À 0',
    options: [
      { value: 'none', label: 'Rien' },
      { value: 'defeat', label: 'Défaite' },
    ],
    when: (v) => v.kind === 'gauge',
  },
  { kind: 'data', key: 'overflow', label: 'Au-delà du maximum, chaque point en trop est perdu par', source: 'playerCounts', none: 'Rien : le surplus est perdu', when: (v) => v.kind === 'gauge' },
  { kind: 'boolean', key: 'test', label: 'Sert aux tests et aux attaques', when: holdsNumber },
  {
    kind: 'list',
    key: 'tiers',
    label: 'Bonus par paliers (vide : la valeur elle-même)',
    itemLabel: 'Palier',
    fields: [
      { kind: 'number', key: 'from', label: 'À partir de', min: 0, max: 999 },
      { kind: 'number', key: 'bonus', label: 'Bonus', min: -6, max: 12 },
    ],
    newItem: () => ({ from: 1, bonus: 0 }),
    when: (v) => holdsNumber(v) && !!v.test,
  },
  { kind: 'text', key: 'reminder', label: 'Rappel sous la case (facultatif)', when: (v) => v.kind === 'check' },
  { kind: 'text', key: 'words', label: 'Dans les textes : singulier, pluriel, autres formes', placeholder: 'ration, rations', rare: (v) => !!v.words, when: (v) => v.kind !== 'group' && v.kind !== 'slot' },
  { kind: 'boolean', key: 'object', label: "Objet (rangé avec les objets sur la carte des étapes)", when: (v) => v.kind === 'value' || v.kind === 'check', rare: (v) => !!v.object },
  { kind: 'boolean', key: 'money', label: 'Monnaie : les prix se paient avec', when: (v) => v.kind === 'value', rare: (v) => !!v.money },
  {
    kind: 'select',
    key: 'map',
    label: 'Sur la carte des étapes',
    options: [
      { value: 'mark', label: 'Un signe' },
      { value: 'quantity', label: 'Les quantités' },
      { value: 'none', label: 'Rien' },
    ],
    rare: (v) => v.map !== 'mark',
    when: (v) => v.kind !== 'group' && v.kind !== 'slot',
  },
];

/**
 * Fields of an element of a group: its rules may point to its neighbours,
 * or to an element of the sheet. What 0 means for a copy is left to the
 * text: whether a group can be defeated is an open question.
 */
export function memberFields(group: PlayerElement, member: PlayerElement, data: Pick<PackData, 'player'>): Field[] {
  const options = (none: string, kinds: PlayerElement['kind'][]) => [
    { value: '', label: none },
    ...(group.members ?? []).filter((m) => m !== member && kinds.includes(m.kind)).map((m) => ({ value: m.id, label: m.name })),
    ...simpleElements(data).filter((e) => kinds.includes(e.kind)).map((e) => ({ value: e.id, label: `${e.name} (commun)` })),
  ];
  return PLAYER_FIELDS.filter((f) => !['atZero', 'group', 'object', 'money'].includes(f.key)).map((f): Field => {
    if (f.kind !== 'data') return f;
    return { kind: 'select', key: f.key, label: f.label, when: f.when, options: options(f.none, f.key === 'maxOf' ? ['value'] : ['value', 'gauge']) };
  });
}

export interface ResourceLike {
  id: string;
  name: string;
  start: number;
  object?: boolean;
}

/** The player elements as resources, those of each copy of a group included: name and value at the start. */
export const playerResources = (data: Pick<PackData, 'player'>): ResourceLike[] =>
  sheetElements(data).map(asResource);

const asResource = (e: PlayerElement): ResourceLike => ({ id: e.id, name: e.name, start: startValue(e), ...(e.object ? { object: true } : {}) });

/** A resource of the pack data, or an element of the character sheet. */
export function findResource(data: PackData, id: string): ResourceLike | undefined {
  const own = data.resources.find((r) => r.id === id);
  if (own) return own;
  const element = findElement(data, id);
  return element && element.kind !== 'group' && element.kind !== 'slot' ? asResource(element) : undefined;
}

// ---- Lookups ----

export function findQuestStep(data: PackData, id: string) {
  for (const quest of data.quests) {
    const step = quest.steps.find((s) => s.id === id);
    if (step) return { quest, step };
  }
  return undefined;
}

/** Name of a landmark, quest or quest step; undefined when it no longer exists. */
export function refName(data: PackData, ref: DataRef): string | undefined {
  switch (ref.kind) {
    case 'landmark':
      return data.landmarks.find((l) => l.id === ref.id)?.name;
    case 'quest':
      return data.quests.find((q) => q.id === ref.id)?.name;
    case 'questStep':
      return findQuestStep(data, ref.id)?.step.name;
    case 'element':
      return findElement(data, ref.id)?.name;
  }
}

/** Reminder printed under a Case à cocher linked to a landmark or to a box of the character sheet. */
export function refReminder(data: PackData, ref: DataRef): string {
  if (ref.kind === 'element') return findElement(data, ref.id)?.reminder ?? '';
  return ref.kind === 'landmark' ? (data.landmarks.find((l) => l.id === ref.id)?.reminder ?? '') : '';
}

export const REF_KIND_LABELS: Record<DataRef['kind'], string> = {
  landmark: 'Repère',
  quest: 'Quête',
  questStep: 'Étape de quête',
  element: 'Fiche du joueur',
};

/** Every landmark, quest and quest step, for pickers and autocompletion. */
export function refTargets(data: PackData): { ref: DataRef; name: string; detail: string }[] {
  return [
    ...data.landmarks.map((l) => ({ ref: { kind: 'landmark' as const, id: l.id }, name: l.name, detail: 'Repère' })),
    ...data.quests.map((q) => ({ ref: { kind: 'quest' as const, id: q.id }, name: q.name, detail: 'Quête' })),
    ...data.quests.flatMap((q) =>
      q.steps.map((s) => ({ ref: { kind: 'questStep' as const, id: s.id }, name: s.name, detail: `Étape · ${q.name}` })),
    ),
  ];
}

export const EFFECT_TARGET_LABELS: Record<EffectTargetKind, string> = {
  landmark: 'Repère',
  resource: 'Ressource',
  track: 'Piste',
  questStep: 'Étape de quête',
  echo: 'Écho',
};

export interface EffectTarget {
  kind: EffectTargetKind;
  id: string;
  name: string;
  outcome?: string;
  /** Another pack of the campaign. */
  pack?: string;
}

/**
 * Elements of the other packs of the campaign an effect may point to: their
 * landmarks and echoes (requis dans une expédition), and their shared
 * resources. Named with the pack's short title.
 */
function campaignTargets(pack: Pack, campaign: CampaignIndex): EffectTarget[] {
  const out: EffectTarget[] = [];
  for (const other of campaign.packs.values()) {
    if (other.id === pack.id) continue;
    const of = (name: string) => `${name} (${other.shortTitle})`;
    for (const l of other.data.landmarks) out.push({ kind: 'landmark', id: l.id, name: of(l.name), pack: other.id });
    for (const r of other.data.resources) if (r.shared) out.push({ kind: 'resource', id: r.id, name: of(r.name), pack: other.id });
    for (const e of other.data.echoes) {
      out.push({ kind: 'echo', id: e.id, name: `${e.subject} (toute issue) (${other.title})`, pack: other.id });
      for (const o of e.outcomes) out.push({ kind: 'echo', id: e.id, name: `${e.subject} : ${o} (${other.title})`, outcome: o, pack: other.id });
    }
  }
  return out;
}

/** Elements an effect may point to, grouped by kind: this pack's, then those of the other packs of the campaign. */
export function effectTargets(pack: Pack, campaign?: CampaignIndex): EffectTarget[] {
  const d = pack.data;
  return [
    ...d.landmarks.map((l) => ({ kind: 'landmark' as const, id: l.id, name: l.name })),
    ...d.resources.map((r) => ({ kind: 'resource' as const, id: r.id, name: r.name })),
    // An element of a group is listed once: the copy it is about is chosen apart.
    ...elementChoices(d).map((e) => ({ kind: 'resource' as const, id: e.id, name: menuName(e) })),
    ...d.tracks.map((t) => ({ kind: 'track' as const, id: t.id, name: t.name })),
    ...d.quests.flatMap((q) => q.steps.map((s) => ({ kind: 'questStep' as const, id: s.id, name: `${q.name} : ${s.name}` }))),
    ...d.echoes.flatMap((e) => [
      { kind: 'echo' as const, id: e.id, name: `${e.subject} (toute issue)` },
      ...e.outcomes.map((o) => ({ kind: 'echo' as const, id: e.id, name: `${e.subject} : ${o}`, outcome: o })),
    ]),
    ...(campaign ? campaignTargets(pack, campaign) : []),
  ];
}

/**
 * Name of the element an effect points to; undefined when it no longer
 * exists. An element of another pack that is absent from the campaign keeps
 * a generic name: the checks report the absent pack.
 */
export function effectTargetName(pack: Pack, target: Effect['target'], campaign?: CampaignIndex): string | undefined {
  if (target.pack && !otherPack(campaign, target.pack)) return `${EFFECT_TARGET_LABELS[target.kind]} d'un pack absent`;
  if (target.kind === 'resource' && !target.pack && whoOf(target.id)) return findElement(pack.data, target.id)?.name;
  return effectTargets(pack, campaign).find(
    (t) => t.kind === target.kind && t.id === target.id && t.outcome === target.outcome && t.pack === target.pack,
  )?.name;
}

export const EFFECT_VERB_LABELS: Record<Effect['verb'], string> = {
  gives: 'Donne',
  consumes: 'Consomme',
  requires: 'Requiert',
  givesMaybeRemoves: 'Donne puis peut retirer',
};

/** Map symbols of the cahier: + obtenu, − consommé, « si » requis, ± obtenu puis peut-être perdu. */
export const EFFECT_VERB_SYMBOLS: Record<Effect['verb'], string> = {
  gives: '+',
  consumes: '−',
  requires: 'si',
  givesMaybeRemoves: '±',
};
