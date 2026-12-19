/**
 * Pack data (données du pack): declared once, referred to by components.
 * Field schemas for the data panel, lookups and labels.
 */
import type { Field } from './catalog';
import { otherPack, type CampaignIndex } from './campaign';
import { DEFEAT_SYMBOLS, type DataRef, type Effect, type EffectTargetKind, type Pack, type PackData } from './types';
import { newId } from './ids';

export function emptyData(): PackData {
  return { landmarks: [], quests: [], tracks: [], resources: [], environments: [], defeats: [], echoes: [] };
}

export type DataKind = keyof PackData;

export interface DataSection {
  kind: DataKind;
  label: string;
  itemLabel: string;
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
      { kind: 'select', key: 'symbol', label: 'Symbole', options: DEFEAT_SYMBOLS.map((s) => ({ value: s, label: s })) },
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
];

/**
 * Characteristics, resources and objects of the character sheet, declared at
 * game level and shared by all packs. The character flap's counters and
 * gauges show them; effects may point to them. `start`: value at the start
 * of the game (prototype).
 */
export const GAME_RESOURCES: { id: string; name: string; start: number; object?: boolean }[] = [
  { id: 'game:pv', name: 'PV', start: 10 },
  { id: 'game:pvmax', name: 'PV max', start: 10 },
  { id: 'game:force', name: 'Force', start: 1 },
  { id: 'game:agilite', name: 'Agilité', start: 1 },
  { id: 'game:esprit', name: 'Esprit', start: 1 },
  { id: 'game:or', name: 'Or', start: 8 },
  { id: 'game:rations', name: 'Rations', start: 2 },
  { id: 'game:fatigue', name: 'Fatigue', start: 0 },
  { id: 'game:torches', name: 'Torches', start: 1 },
  { id: 'game:charges', name: 'Charges de la torche', start: 3 },
  { id: 'game:bandages', name: 'Bandages', start: 0 },
  { id: 'game:pioche', name: 'Pioche', start: 0, object: true },
  { id: 'game:corde', name: 'Corde', start: 0, object: true },
];

/** A resource of the pack data or of the game. */
export function findResource(data: PackData, id: string): { id: string; name: string; start: number; object?: boolean } | undefined {
  return data.resources.find((r) => r.id === id) ?? GAME_RESOURCES.find((r) => r.id === id);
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
  }
}

/** Reminder printed under a Case à cocher linked to a landmark. */
export function refReminder(data: PackData, ref: DataRef): string {
  return ref.kind === 'landmark' ? (data.landmarks.find((l) => l.id === ref.id)?.reminder ?? '') : '';
}

export const REF_KIND_LABELS: Record<DataRef['kind'], string> = {
  landmark: 'Repère',
  quest: 'Quête',
  questStep: 'Étape de quête',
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
    ...[...d.resources, ...GAME_RESOURCES].map((r) => ({ kind: 'resource' as const, id: r.id, name: r.name })),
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
