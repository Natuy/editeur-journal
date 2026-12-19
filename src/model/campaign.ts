/**
 * Campaign (lot 6): packs that refer to each other — a hub and the
 * expeditions that start from it, after the packs they follow.
 *
 * On disk a campaign is a folder holding the game file (jeu.json: common
 * character flap, library) and one sub-folder per pack (see files.ts). In
 * the editor, the packs of the campaign other than the one being edited are
 * read through a CampaignIndex: what a reference needs to show and check
 * itself (titles and pack data), nothing of their layout.
 *
 * A reference to another pack stores that pack's id and the target's id,
 * plus the names as they were (label, subject, title). The names are read
 * from the campaign when the pack is there, so a rename shows everywhere;
 * the stored names are what is shown when the pack is absent (pack opened
 * alone), and they are brought up to date when the campaign is saved.
 */
import { refName } from './data';
import type { Block, DataRef, Inline, Pack, PackData, PackLinks, Resource, RichText } from './types';

/** What the other packs of the campaign expose to references. */
export interface CampaignPack {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  data: PackData;
  links: PackLinks;
}

export interface CampaignIndex {
  /** Name of the campaign (its folder). */
  title: string;
  packs: ReadonlyMap<string, CampaignPack>;
}

/** Short title of a pack, added after a reference from another pack. */
export const shortTitleOf = (pack: Pick<Pack, 'title' | 'shortTitle'>): string => pack.shortTitle?.trim() || pack.title;

export function summaryOf(pack: Pack): CampaignPack {
  return { id: pack.id, number: pack.number, title: pack.title, shortTitle: shortTitleOf(pack), data: pack.data, links: pack.links };
}

export function campaignIndex(title: string, packs: Pack[]): CampaignIndex {
  return { title, packs: new Map(packs.map((p) => [p.id, summaryOf(p)])) };
}

/** Another pack of the campaign, if it is there. */
export function otherPack(index: CampaignIndex | undefined, id: string): CampaignPack | undefined {
  return index?.packs.get(id);
}

// ---- Keys of cross-pack references in plain fields (Compteur) ----

/** A resource of another pack, in a field that holds an id: « @pack/id ». */
export const crossKey = (pack: string, id: string): string => `@${pack}/${id}`;

export function parseCrossKey(key: string): { pack: string; id: string } | undefined {
  const m = /^@([^/]+)\/(.+)$/.exec(key);
  return m ? { pack: m[1], id: m[2] } : undefined;
}

// ---- Shared resources ----

/** Shared resources of the hub a pack starts from: its quest flap may show them. */
export function sharedResources(index: CampaignIndex | undefined, pack: Pick<Pack, 'links'>): { pack: CampaignPack; resource: Resource }[] {
  const hub = pack.links.hub && otherPack(index, pack.links.hub.pack);
  return hub ? hub.data.resources.filter((r) => r.shared).map((resource) => ({ pack: hub, resource })) : [];
}

/** The shared resource a Compteur's key « @pack/id » points to, if that pack is there and still shares it. */
export function findCrossResource(index: CampaignIndex | undefined, key: string): Resource | undefined {
  const k = parseCrossKey(key);
  return k ? otherPack(index, k.pack)?.data.resources.find((r) => r.id === k.id && r.shared) : undefined;
}

// ---- What a reference to another pack resolves to ----

export type CrossStatus = 'ok' | 'missingPack' | 'missingTarget';

export interface CrossResolved {
  /** Name of the target (label, subject), current when found. */
  name: string;
  /** Title shown after it: the short title for a landmark, the title for an echo. */
  origin: string;
  status: CrossStatus;
}

/** A Mot-clé pointing to another pack. */
export function resolveCrossKeyword(item: Extract<Inline, { type: 'keyword' }>, index: CampaignIndex | undefined): CrossResolved {
  const other = otherPack(index, item.ref!.pack!);
  if (!other) return { name: item.label, origin: item.origin ?? '', status: 'missingPack' };
  const name = refName(other.data, item.ref as DataRef);
  return { name: name ?? item.label, origin: other.shortTitle, status: name === undefined ? 'missingTarget' : 'ok' };
}

/** A Renvoi d'écho pointing to another pack. */
export function resolveCrossEcho(item: Extract<Inline, { type: 'echoRef' }>, index: CampaignIndex | undefined): CrossResolved {
  const other = otherPack(index, item.packId!);
  if (!other) return { name: item.subject, origin: item.pack, status: 'missingPack' };
  const echo = other.data.echoes.find((e) => e.id === item.ref);
  const status = !echo || !echo.outcomes.includes(item.outcome) ? 'missingTarget' : 'ok';
  return { name: echo?.subject ?? item.subject, origin: other.title, status };
}

// ---- Bringing the stored names up to date ----

function refreshInline(item: Inline, index: CampaignIndex): Inline {
  if (item.type === 'keyword' && item.ref?.pack) {
    const r = resolveCrossKeyword(item, index);
    if (r.status === 'missingPack' || (r.name === item.label && r.origin === item.origin)) return item;
    return { ...item, label: r.name, origin: r.origin };
  }
  if (item.type === 'echoRef' && item.packId) {
    const r = resolveCrossEcho(item, index);
    if (r.status === 'missingPack' || (r.name === item.subject && r.origin === item.pack)) return item;
    return { ...item, subject: r.name, pack: r.origin };
  }
  return item;
}

const isRich = (v: unknown): v is RichText =>
  Array.isArray(v) && v.length > 0 && v.every((i) => i && typeof i === 'object' && typeof (i as Inline).type === 'string' && 'type' in i && !('id' in i));

/** A value with the cross-pack references of its rich texts refreshed; same value if nothing changed. */
function refreshValue<T>(value: T, index: CampaignIndex): T {
  if (isRich(value)) {
    const next = value.map((i) => refreshInline(i, index));
    return (next.some((x, k) => x !== value[k]) ? next : value) as T;
  }
  if (Array.isArray(value)) {
    const next = value.map((v) => refreshValue(v, index));
    return (next.some((x, k) => x !== value[k]) ? next : value) as T;
  }
  if (value && typeof value === 'object') {
    let out: Record<string, unknown> | undefined;
    for (const [k, v] of Object.entries(value)) {
      const n = refreshValue(v, index);
      if (n !== v) (out ??= { ...(value as Record<string, unknown>) })[k] = n;
    }
    return (out ?? value) as T;
  }
  return value;
}

const titleIn = (index: CampaignIndex, pack: string, old: string) => otherPack(index, pack)?.title ?? old;

function refreshLinks(links: PackLinks, index: CampaignIndex): PackLinks {
  if (!links.hub) return links;
  const other = otherPack(index, links.hub.pack);
  if (!other) return links;
  const shortTitle = other.shortTitle.trim();
  if (other.title === links.hub.title && shortTitle === (links.hub.shortTitle ?? '')) return links;
  return { hub: { ...links.hub, title: other.title, shortTitle } };
}

/** The hub's expeditions with the current titles of their packs. */
function refreshExpeditions(data: PackData, index: CampaignIndex): PackData {
  const expeditions = data.expeditions.map((e) => (titleIn(index, e.pack, e.title) !== e.title ? { ...e, title: titleIn(index, e.pack, e.title) } : e));
  return expeditions.every((e, k) => e === data.expeditions[k]) ? data : { ...data, expeditions };
}

/**
 * The pack with the stored names of its references to other packs brought
 * up to date (renames done in those packs). Same pack if nothing changed.
 */
export function refreshCrossRefs(pack: Pack, index: CampaignIndex): Pack {
  const sheets = refreshValue(pack.sheets, index);
  const folder = refreshValue(pack.folder, index);
  const questFlap = refreshValue(pack.questFlap, index);
  const data = refreshExpeditions(refreshValue(pack.data, index), index);
  const links = refreshLinks(pack.links, index);
  if (sheets === pack.sheets && folder === pack.folder && questFlap === pack.questFlap && data === pack.data && links === pack.links) return pack;
  return { ...pack, sheets, folder, questFlap, data, links };
}

// ---- Listing the references to other packs ----

export interface CrossRef {
  /** Pack pointed to. */
  pack: string;
  /** What is pointed to, for messages: « le mot-clé « Contact au port » ». */
  what: string;
  /** The target is not in that pack (only meaningful when the pack is there). */
  missingTarget: (other: CampaignPack) => boolean;
}

/** References to other packs held by a block (its own fields, not its children's). */
export function blockCrossRefs(block: Block, richTexts: RichText[]): CrossRef[] {
  const out: CrossRef[] = [];
  for (const rt of richTexts) {
    for (const item of rt) {
      if (item.type === 'keyword' && item.ref?.pack)
        out.push({ pack: item.ref.pack, what: `Le mot-clé « ${item.label} »`, missingTarget: (o) => refName(o.data, item.ref!) === undefined });
      if (item.type === 'echoRef' && item.packId)
        out.push({
          pack: item.packId,
          what: `Le renvoi d'écho « ${item.subject} : ${item.outcome} »`,
          missingTarget: (o) => !o.data.echoes.find((e) => e.id === item.ref)?.outcomes.includes(item.outcome),
        });
    }
  }
  for (const effect of block.effects ?? []) {
    const t = effect.target;
    if (!t.pack) continue;
    out.push({
      pack: t.pack,
      what: 'Un effet',
      missingTarget: (o) => {
        if (t.kind === 'landmark') return !o.data.landmarks.some((l) => l.id === t.id);
        if (t.kind === 'resource') return !o.data.resources.some((r) => r.id === t.id && r.shared);
        if (t.kind === 'echo') {
          const echo = o.data.echoes.find((e) => e.id === t.id);
          return !echo || (t.outcome !== undefined && !echo.outcomes.includes(t.outcome));
        }
        return true;
      },
    });
  }
  if (block.type === 'counter') {
    const key = parseCrossKey(block.params.resource);
    if (key) out.push({ pack: key.pack, what: 'Le compteur', missingTarget: (o) => !o.data.resources.some((r) => r.id === key.id && r.shared) });
  }
  return out;
}
