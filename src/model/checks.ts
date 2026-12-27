/**
 * Contrôles de cohérence et de format (cahier des charges, lot 4). Errors
 * block the export; warnings do not. Each issue points to the face, and to
 * the component when there is one, so that the list can lead to it.
 */
import { gameOf } from './game';
import type { OverflowResult } from '../layout/overflow';
import { describe } from '../layout/overflow';
import { conditionChoices, effectFlow, enemyOf, listTests, lowAfter, perCopy, type FlowItem } from './balance';
import { blockCrossRefs, echoReads, otherPack, parseCrossKey, type CampaignIndex } from './campaign';
import { DATA_SECTIONS, effectTargetName, findResource, playerResources, refName } from './data';
import { allStrings, brokenRefs, refIndex, refNumbers } from './refs';
import { declaredEffects, richTexts } from './effects';
import { allSheets, faceName, sheetLabel, stepNumbers, sheetLocation, lastDay } from './pack';
import { baseId, elementName, findElement, groupLife, isShown, plainName, shownElements, whoOf } from './player';
import { faceDirectory, lockNoticeText, ownEffects, parseTarget } from './hub';
import type { Block, Effect, Inline, Pack, RichText, Sheet } from './types';

/** Rich texts inside a data item. */
function allRich(value: unknown, out: RichText[] = []): RichText[] {
  if (Array.isArray(value)) {
    if (value.length && value.every((v) => v && typeof v === 'object' && typeof (v as Inline).type === 'string')) out.push(value as RichText);
    else value.forEach((v) => allRich(v, out));
  } else if (value && typeof value === 'object') Object.values(value).forEach((v) => allRich(v, out));
  return out;
}

export type IssueLevel = 'error' | 'warning';

export interface Issue {
  level: IssueLevel;
  message: string;
  /** Where: « Jour 1 · Face 4 · §5 », or « Données du pack · Repères ». */
  where: string;
  /** In the pack data or the pack sheet rather than on a face: the list opens the data panel. */
  data?: boolean;
  sheetId: string;
  faceIndex: number;
  blockId?: string;
}

export { sheetLabel };

/** Every block of a face with its top-level block, depth first. */
function walk(blocks: Block[], visit: (block: Block, top: Block) => void): void {
  for (const top of blocks) {
    const go = (b: Block) => {
      visit(b, top);
      b.children?.forEach(go);
    };
    go(top);
  }
}

interface Place {
  sheet: Sheet;
  faceIndex: number;
  top: Block;
  block: Block;
}

/** Sheets in reading order (steps, days), then the flaps. */
function readingSheets(pack: Pack): Sheet[] {
  return [...pack.sheets, pack.folder];
}


/**
 * `campaign`: the packs of the open campaign; undefined when the pack is
 * opened alone (its references to other packs are then only signalled).
 */
export function runChecks(pack: Pack, overflow: ReadonlyMap<string, OverflowResult> = new Map(), campaign?: CampaignIndex): Issue[] {
  const issues: Issue[] = [];
  const numbers = stepNumbers(pack);
  const data = pack.data;

  const whereOf = (sheet: Sheet, faceIndex: number, top?: Block) => {
    const parts = [sheetLabel(pack, sheet)];
    if (sheet.faces.length > 1) parts.push(faceName(sheet, faceIndex));
    if (top?.type === 'step') parts.push(`§${numbers.get(top.id)}`);
    return parts.join(' · ');
  };
  const add = (level: IssueLevel, message: string, sheet: Sheet, faceIndex: number, top?: Block, block?: Block) =>
    issues.push({ level, message, where: whereOf(sheet, faceIndex, top), sheetId: sheet.id, faceIndex, blockId: (block ?? top)?.id });

  const places: Place[] = [];
  for (const sheet of allSheets(pack)) sheet.faces.forEach((face, faceIndex) => walk(face.blocks, (block, top) => places.push({ sheet, faceIndex, top, block })));

  // ---- Une face déborde de sa surface imprimable ----
  for (const sheet of allSheets(pack)) {
    sheet.faces.forEach((face, faceIndex) => {
      const result = overflow.get(face.id);
      if (result && !result.fits) add('error', `La face ${describe(result)} : raccourcis le texte ou déplace un composant.`, sheet, faceIndex);
    });
  }

  // ---- Un renvoi vise une étape, un repère ou un écho qui n'existe pas ----
  const echoIds = new Set(data.echoes.map((e) => e.id));
  for (const { sheet, faceIndex, top, block } of places) {
    const err = (message: string) => add('error', message, sheet, faceIndex, top, block);
    for (const rt of richTexts({ ...block, children: undefined } as Block)) {
      for (const item of rt) {
        if (item.type === 'stepRef' && !numbers.has(item.ref)) err("Un renvoi d'étape vise une étape supprimée.");
        if (item.type === 'keyword' && item.ref && !item.ref.pack && refName(data, item.ref) === undefined)
          err(`Le mot-clé « ${item.label} » renvoie à un élément supprimé des données du pack.`);
        if (item.type === 'echoRef' && item.ref && !item.packId && !echoIds.has(item.ref)) err(`Le renvoi d'écho « ${item.subject} » vise un écho supprimé.`);
        if (item.type === 'env' && !data.environments.some((e) => e.id === item.ref)) err("Un badge d'environnement vise un environnement supprimé.");
      }
    }
    const p = block.params as Record<string, unknown>;
    if (block.type === 'checkbox' && block.params.ref && refName(data, block.params.ref) === undefined)
      err(`La case « ${block.params.label || 'à cocher'} » renvoie à un élément supprimé des données du pack.`);
    if (block.type === 'echoLine' && !echoIds.has(block.params.echo)) err("La ligne d'écho ne vise aucun écho des données du pack.");
    if (block.type === 'defeatBox' && !data.defeats.some((d) => d.id === block.params.defeat)) err("L'encart de défaite ne vise aucun encart des données du pack.");
    if (block.type === 'dayHeader' && p.environment && !data.environments.some((e) => e.id === p.environment))
      err("L'en-tête de jour vise un environnement supprimé.");
    if (block.type === 'track' && block.params.track && !data.tracks.some((t) => t.id === block.params.track) && findElement(data, block.params.track)?.kind !== 'boxes') err('La piste vise une piste supprimée.');
    if (block.type === 'counter' && block.params.resource && !block.params.resource.startsWith('@') && !findResource(data, block.params.resource))
      err('Le compteur vise une ressource supprimée.');
    if (block.type === 'slot' && block.params.slot && findElement(data, block.params.slot)?.kind !== 'slot') err("Le composant Emplacement vise un emplacement supprimé de la fiche du joueur.");
    if (block.type === 'groupSheet' && findElement(data, block.params.group)?.kind !== 'group')
      err(block.params.group ? 'La Fiche de groupe vise un groupe supprimé de la fiche du joueur.' : 'La Fiche de groupe ne vise aucun groupe : choisis-en un, déclaré dans « Éléments du joueur ».');
    for (const effect of declaredEffects(block)) {
      if (effect.target.pack) continue; // checked with the references to other packs
      if (effectTargetName(pack, effect.target) === undefined) err('Un effet vise un élément supprimé des données du pack.');
      else if (effect.target.kind === 'echo' && effect.target.outcome && !data.echoes.find((e) => e.id === effect.target.id)?.outcomes.includes(effect.target.outcome))
        err(`Un effet vise l'issue « ${effect.target.outcome} », qui n'existe plus.`);
    }
  }

  // ---- Une référence vise un pack, un repère, un écho ou une ressource absent de la campagne ----
  // Error when the pack is in the campaign but no longer declares the
  // target; warning when the pack is not open (pack opened alone, or pack
  // missing from the campaign folder): it cannot be checked.
  const packName = (id: string, fallback: string) => otherPack(campaign, id)?.title ?? fallback;
  for (const { sheet, faceIndex, top, block } of places) {
    for (const ref of blockCrossRefs(block, richTexts({ ...block, children: undefined } as Block))) {
      const other = otherPack(campaign, ref.pack);
      if (!other) add('warning', `${ref.what} renvoie à un pack absent${campaign ? ' de la campagne' : ' : ouvre la campagne pour le vérifier'}.`, sheet, faceIndex, top, block);
      else if (ref.missingTarget(other)) add('error', `${ref.what} vise un élément qui n'existe plus dans « ${other.title} ».`, sheet, faceIndex, top, block);
    }
  }
  const linkIssue = (level: IssueLevel, message: string) =>
    issues.push({ level, message, where: 'Fiche du pack · dépendances', data: true, sheetId: pack.sheets[0]?.id ?? '', faceIndex: 0 });
  // ---- L'univers du pack n'est pas celui qui est ouvert ----
  if (!gameOf(data.universe))
    issues.push({
      level: 'warning',
      message: `Ce pack appartient à l'univers « ${data.universe.name} », inconnu de ce navigateur : importe son fichier du jeu dans « Univers ».`,
      where: 'Univers',
      data: true,
      sheetId: pack.sheets[0]?.id ?? '',
      faceIndex: 0,
    });
  const links = [...(pack.links.hub ? [{ ...pack.links.hub, role: 'Le hub', e: '' }] : []), ...pack.data.expeditions.map((x) => ({ ...x, role: "L'expédition", e: 'e' }))];
  for (const link of links) {
    if (!link.pack) linkIssue('error', `${link.role} déclaré${link.e} ne vise aucun pack.`);
    else if (link.pack === pack.id) linkIssue('error', `${link.role} déclaré${link.e} est ce pack lui-même.`);
    else if (!otherPack(campaign, link.pack))
      linkIssue('warning', `${link.role} « ${packName(link.pack, link.title)} » est absent${link.e}${campaign ? ' de la campagne' : ' : ouvre la campagne pour le vérifier'}.`);
  }
  if (campaign) {
    // Each side of a dependency is declared by its own pack: they must agree.
    const hub = pack.links.hub && otherPack(campaign, pack.links.hub.pack);
    if (hub && !hub.data.expeditions.some((e) => e.pack === pack.id))
      linkIssue('warning', `Ce pack part du hub « ${hub.title} », qui ne le déclare pas parmi ses expéditions.`);
    for (const e of pack.data.expeditions) {
      const exp = otherPack(campaign, e.pack);
      if (exp && exp.links.hub?.pack !== pack.id) linkIssue('warning', `L'expédition « ${exp.title} » ne déclare pas ce pack comme son hub.`);
    }
  }

  // ---- Un renvoi (§ ou jour) pointe dans le vide ----
  // Written ones are linked when typed or opened (refs.ts): what is left
  // as text has no target.
  const refIdx = refIndex(pack);
  const refNums = refNumbers(pack);
  // A hub's calendar runs from day 1 to its last day: its free days have no header.
  const lastEvent = pack.type === 'hub' ? lastDay(pack) : 0;
  const calendarDays = new Set(Array.from({ length: lastEvent }, (_, i) => i + 1));
  for (const { sheet, faceIndex, top, block } of places) {
    const texts = allStrings(block.params);
    for (const rt of richTexts({ ...block, children: undefined } as Block))
      for (const item of rt) if (item.type === 'dayRef' && !refNums.has(item.ref)) add('error', 'Un renvoi de jour vise un en-tête de jour supprimé.', sheet, faceIndex, top, block);
    for (const message of new Set(texts.flatMap((t) => brokenRefs(t, refIdx, refNums, calendarDays)))) add('error', message, sheet, faceIndex, top, block);
  }
  const dataIssue = (message: string, where: string) =>
    issues.push({ level: 'error', message, where, data: true, sheetId: pack.sheets[0]?.id ?? '', faceIndex: 0 });
  for (const section of DATA_SECTIONS) {
    for (const item of pack.data[section.kind] as unknown as Record<string, unknown>[]) {
      const name = String(item.name ?? item.title ?? item.subject ?? '');
      const found = new Set(allStrings(item).flatMap((t) => brokenRefs(t, refIdx, refNums, calendarDays)));
      for (const rt of allRich(item)) for (const i of rt) if ((i.type === 'stepRef' || i.type === 'dayRef') && !refNums.has(i.ref)) found.add('Un renvoi vise un élément supprimé.');
      for (const message of found) dataIssue(message, `Données du pack · ${section.itemLabel} « ${name} »`);
    }
  }
  for (const row of pack.nightRows) for (const message of new Set(allStrings(row).flatMap((t) => brokenRefs(t, refIdx, refNums, calendarDays)))) dataIssue(message, 'Fiche du pack · lignes de nuit communes');
  for (const message of brokenRefs(pack.newRule, refIdx, refNums, calendarDays)) dataIssue(message, 'Fiche du pack · règle nouvelle');

  // ---- Une feuille de remplacement vise un lieu du hub et une issue déclarée ; deux expéditions ne remplacent pas le même lieu ----
  for (const sheet of pack.sheets) {
    if (sheet.role !== 'replacement') continue;
    const link = pack.links.hub;
    const hub = link ? otherPack(campaign, link.pack) : undefined;
    if (!link) add('error', "La feuille de remplacement ne peut viser aucun lieu : ce pack ne part d'aucun hub (fiche du pack).", sheet, 0);
    else if (!sheet.item) add('error', 'La feuille de remplacement ne vise aucun lieu : choisis-le dans les paramètres de la feuille.', sheet, 0);
    else if (!hub) add('warning', `La feuille de remplacement vise un lieu d'un hub absent${campaign ? ' de la campagne' : ' : ouvre la campagne pour le vérifier'}.`, sheet, 0);
    else if (!hub.data.locations.some((l) => l.id === sheet.item)) add('error', `La feuille de remplacement vise un lieu qui n'existe plus dans « ${hub.title} ».`, sheet, 0);
    else {
      const rivals = [...campaign!.packs.values()].filter((o) => o.id !== pack.id && o.links.hub?.pack === hub.id && o.replaces.includes(sheet.item!));
      if (rivals.length)
        add('warning', `${rivals.map((o) => `« ${o.title} »`).join(' et ')} remplace${rivals.length > 1 ? 'nt' : ''} aussi ce lieu : la dernière expédition jouée l'emporte.`, sheet, 0);
    }
    const c = sheet.condition;
    const owner = c?.pack ? otherPack(campaign, c.pack)?.data : data;
    if (c && owner && !owner.echoes.find((e) => e.id === c.id)?.outcomes.includes(c.outcome))
      add('error', `La condition du remplacement vise l'issue « ${c.subject} : ${c.outcome} », qui n'existe plus.`, sheet, 0);
  }

  // ---- La feuille de création est commune à tous les packs ----
  for (const sheet of pack.sheets)
    if (sheet.role === 'creation')
      add('warning', "La feuille de création est commune à tous les packs : range-la dans le jeu depuis les paramètres de la feuille.", sheet, 0);

  // ---- Une feuille de lieu ou d'événement vise un lieu ou un événement déclaré ----
  for (const sheet of pack.sheets) {
    if (sheet.role === 'location' && !data.locations.some((l) => l.id === sheet.item))
      add('error', "La feuille de lieu ne vise aucun lieu des données du pack : choisis-le dans les paramètres de la feuille.", sheet, 0);
    if (sheet.role === 'event' && !data.events.some((e) => e.id === sheet.item))
      add('error', "La feuille d'événement ne vise aucun événement des données du pack : choisis-le dans les paramètres de la feuille.", sheet, 0);
  }

  // ---- Composants du hub : renvoi vers une face supprimée, lieu introuvable ----
  // A renvoi to another pack follows the rule of the references between packs.
  const directory = faceDirectory(pack, campaign);
  const sheetLocationOf = (sheet: Sheet) => sheetLocation(pack, sheet);
  for (const { sheet, faceIndex, top, block } of places) {
    if (block.type === 'faceLink') {
      const target = parseTarget(block.params.target);
      const elsewhere = target?.pack && target.pack !== pack.id ? target.pack : undefined;
      if (!target) add('error', 'Le renvoi vers une face ne vise aucune face : choisis sa cible.', sheet, faceIndex, top, block);
      else if (elsewhere && !otherPack(campaign, elsewhere))
        add('warning', `Un renvoi vers une face vise un pack absent${campaign ? ' de la campagne' : ' : ouvre la campagne pour le vérifier'}.`, sheet, faceIndex, top, block);
      else if (target.kind === 'face' && !directory.names.has(block.params.target)) add('error', 'Un renvoi vers une face vise une face supprimée.', sheet, faceIndex, top, block);
    }
    if (block.type === 'locationHeader' && sheet.role !== 'replacement') {
      const id = block.params.location || sheetLocationOf(sheet)?.id;
      if (!data.locations.some((l) => l.id === id)) add('error', "L'en-tête de lieu ne vise aucun lieu des données du pack.", sheet, faceIndex, top, block);
    }
    if (block.type === 'lockNotice' && !block.params.text.trim() && !lockNoticeText(data, sheetLocationOf(sheet)))
      add('warning', "La mention de verrou n'a pas de condition : le lieu de la feuille est ouvert dès le début.", sheet, faceIndex, top, block);
    if (block.type === 'enemy' && block.params.enemy && !data.enemies.some((e) => e.id === block.params.enemy))
      add('error', 'Le bloc ennemi renvoie à un ennemi supprimé des données du pack.', sheet, faceIndex, top, block);
    if (block.type === 'tierTable') {
      const v = block.params.value;
      if (!v) add('warning', 'La table de paliers ne suit aucune valeur : choisis une piste ou une ressource.', sheet, faceIndex, top, block);
      else if (!data.tracks.some((t) => t.id === v) && !data.resources.some((r) => r.id === v))
        add('error', 'La table de paliers suit une piste ou une ressource supprimée.', sheet, faceIndex, top, block);
    }
    if (block.type === 'locationChange') {
      add('warning', "L'encart de lieu modifié n'est plus proposé : déplace son texte dans les feuilles de lieu du hub (réactions à un écho) ou dans une feuille de remplacement, puis supprime-le.", sheet, faceIndex, top, block);
      for (const entry of block.params.entries) {
        const ref = parseCrossKey(entry.location);
        if (!ref) continue;
        const hub = otherPack(campaign, ref.pack);
        if (!hub) add('warning', `Le lieu « ${entry.label || '?'} » est celui d'un hub absent${campaign ? ' de la campagne' : ' : ouvre la campagne pour le vérifier'}.`, sheet, faceIndex, top, block);
        else if (!hub.data.locations.some((l) => l.id === ref.id)) add('error', `Le lieu « ${entry.label || '?'} » n'est plus déclaré dans « ${hub.title} ».`, sheet, faceIndex, top, block);
      }
    }
    if (block.type === 'locationIndex' || block.type === 'calendar') {
      const missing =
        block.type === 'locationIndex'
          ? data.locations.filter((l) => !directory.locationSheets.has(l.id) && (!block.params.locations.length || block.params.locations.includes(l.id))).map((l) => `Lieu ${l.number} · ${l.name}`)
          : data.events.filter((e) => !directory.eventSheets.has(e.id)).map((e) => `${e.code.trim() ? `${e.code.trim()} · ` : ''}${e.name}`);
      for (const name of missing) add('warning', `« ${name} » n'a pas de feuille : ses renvois ne mènent nulle part.`, sheet, faceIndex, top, block);
    }
  }

  // ---- Lieu verrouillé sans déblocage, événement sans jour ou sur le jour d'un autre ----
  if (data.locations.length || data.events.length) {
    const stay = lastDay(pack);
    for (const l of data.locations) {
      const where = `Données du pack · Lieu « ${l.name} »`;
      if (l.lockKind === 'event' && !data.events.some((e) => e.id === l.lockEvent))
        dataIssue(`Le lieu « ${l.name} » est verrouillé, mais aucun événement ne le débloque : choisis l'événement qui l'ouvre.`, where);
      if (l.lockKind === 'day' && (l.lockDay < 1 || (stay > 0 && l.lockDay > stay)))
        dataIssue(`Le lieu « ${l.name} » ne s'ouvre qu'au jour ${l.lockDay}, hors du ${pack.type === 'hub' ? 'séjour' : 'pack'} (jours 1 à ${stay || '?'}) : rien ne le débloque.`, where);
    }
    const byDay = new Map<number, string[]>();
    for (const e of data.events) {
      const name = `${e.code.trim() ? `${e.code.trim()} · ` : ''}${e.name}`;
      if (!(e.day >= 1)) dataIssue(`L'événement « ${name} » n'a pas de jour.`, `Données du pack · Événement « ${name} »`);
      else byDay.set(e.day, [...(byDay.get(e.day) ?? []), name]);
    }
    for (const [day, names] of byDay)
      if (names.length > 1) dataIssue(`Plusieurs événements tombent le jour ${day} : ${names.map((n) => `« ${n} »`).join(', ')}.`, `Données du pack · Événements`);
  }

  // ---- Feuille vide ----
  // One message instead of one per missing component; a pack not started yet has nothing wrong in it.
  const isEmpty = (sheet: Sheet) => sheet.faces.every((f) => !f.blocks.length);
  const blank = pack.sheets.every(isEmpty);
  if (blank) add('warning', 'Le pack est encore vide : ajoute des composants sur ses feuilles.', pack.sheets[0] ?? pack.folder, 0);

  // ---- Un jour n'a pas d'en-tête ou pas de bandeau de fin ----
  const days = new Map<number, { header: boolean; banner: boolean; sheet: Sheet; faceIndex: number }>();
  for (const sheet of pack.sheets) {
    if (sheet.role !== 'day') continue;
    for (const d of sheet.days) if (!days.has(d)) days.set(d, { header: false, banner: false, sheet, faceIndex: 0 });
    let day: number | undefined = sheet.days[0];
    sheet.faces.forEach((face, faceIndex) =>
      face.blocks.forEach((b) => {
        if (b.type === 'dayHeader') {
          day = b.params.day;
          const entry = days.get(day) ?? { header: false, banner: false, sheet, faceIndex };
          days.set(day, { ...entry, header: true, sheet, faceIndex });
        }
        if (b.type === 'endBanner' && day !== undefined) {
          const entry = days.get(day) ?? { header: false, banner: false, sheet, faceIndex };
          days.set(day, { ...entry, banner: true });
        }
      }),
    );
  }
  if (!blank)
    for (const sheet of pack.sheets.filter(isEmpty)) {
      const missing = [...days.values()].some((d) => d.sheet === sheet && !(d.header && d.banner));
      add(missing ? 'error' : 'warning', missing ? "La feuille est vide : il manque l'en-tête de jour et le bandeau de fin." : 'La feuille est vide.', sheet, 0);
    }
  for (const [day, entry] of [...days].sort((a, b) => a[0] - b[0])) {
    if (isEmpty(entry.sheet)) continue;
    if (!entry.header) add('error', `Le jour ${day} n'a pas d'en-tête de jour.`, entry.sheet, entry.faceIndex);
    if (!entry.banner) add('error', `Le jour ${day} n'a pas de bandeau de fin.`, entry.sheet, entry.faceIndex);
  }

  // ---- Le badge de défaite d'un jour renvoie à un encart absent ----
  const placedDefeats = new Set(places.filter((p) => p.block.type === 'defeatBox').map((p) => (p.block.params as { defeat: string }).defeat));
  for (const { sheet, faceIndex, top, block } of places) {
    const symbols = new Set<string>();
    // A day header may leave out its badge (second face of a day: « Jour 1 · ◌ Brume »).
    if (block.type === 'dayHeader' && block.params.defeatSymbol.trim()) symbols.add(block.params.defeatSymbol);
    for (const rt of richTexts({ ...block, children: undefined } as Block)) for (const item of rt) if (item.type === 'defeat') symbols.add(item.symbol);
    // A return or replacement sheet is read in the hub: its badges point to the hub's encarts, placed on the hub's folder.
    if ((sheet.role === 'return' || sheet.role === 'replacement') && pack.links.hub?.pack) {
      const hub = otherPack(campaign, pack.links.hub.pack);
      if (hub)
        for (const symbol of symbols)
          if (!hub.data.defeats.some((d) => d.symbol === symbol))
            add('error', `Le badge de défaite ${symbol} renvoie à un encart absent des données du hub (${hub.shortTitle || hub.title}).`, sheet, faceIndex, top, block);
      continue;
    }
    for (const symbol of symbols) {
      const defeat = data.defeats.find((d) => d.symbol === symbol);
      if (!defeat) add('error', `Le badge de défaite ${symbol} renvoie à un encart absent des données du pack.`, sheet, faceIndex, top, block);
      else if (!placedDefeats.has(defeat.id))
        add('error', `Le badge de défaite ${symbol} renvoie à l'encart « ${defeat.title} », absent de la face défaite de la chemise.`, sheet, faceIndex, top, block);
    }
  }

  // ---- Une ligne d'écho n'a pas de règle d'attribution ----
  // The cahier puts the rule on the face bilan; Récompenses, which attributes
  // the echoes, may also close the last day (author's decision): any step counts.
  // The other packs of the campaign count: a return attributes the echoes of its hub, an expedition tests its landmarks.
  const elsewhere = (kind: Effect['target']['kind'], id: string, verbs: Effect['verb'][]) =>
    !!campaign && [...campaign.packs.values()].some((o) => o.id !== pack.id && o.effects.some(({ effect: e }) => e.target.kind === kind && e.target.pack === pack.id && e.target.id === id && verbs.includes(e.verb)));
  const attributed = new Set<string>();
  for (const { block } of places)
    ownEffects(block).forEach((e) => e.target.kind === 'echo' && e.verb !== 'requires' && e.verb !== 'consumes' && attributed.add(e.target.id));
  for (const { sheet, faceIndex, top, block } of places) {
    if (block.type !== 'echoLine' || !echoIds.has(block.params.echo) || attributed.has(block.params.echo)) continue;
    if (elsewhere('echo', block.params.echo, ['gives', 'givesMaybeRemoves'])) continue;
    const echo = data.echoes.find((e) => e.id === block.params.echo)!;
    add('warning', `L'écho « ${echo.subject} » n'a pas de règle d'attribution (effet « Donne » sur cet écho, dans les Récompenses par exemple).`, sheet, faceIndex, top, block);
  }

  // ---- Effects in reading order: landmarks and resources ----
  const ordered: { effect: Effect; place: Place; index: number }[] = [];
  /** The same, the options of a Choix kept apart: the player picks one. */
  const flow: { item: FlowItem; place: Place }[] = [];
  let index = 0;
  for (const sheet of readingSheets(pack)) {
    sheet.faces.forEach((face, faceIndex) => {
      for (const top of face.blocks) {
        // A step and what it holds are read at once: they share an index.
        const i = index++;
        walk([top], (block) => {
          const place = { sheet, faceIndex, top, block };
          declaredEffects(block).forEach((effect) => ordered.push({ effect, place, index: i }));
          effectFlow(block).forEach((item) => perCopy(item, data).forEach((one) => flow.push({ item: one, place })));
        });
      }
    });
  }

  for (const landmark of data.landmarks) {
    const uses = ordered.filter((o) => o.effect.target.kind === 'landmark' && o.effect.target.id === landmark.id);
    const gives = uses.filter((o) => o.effect.verb === 'gives' || o.effect.verb === 'givesMaybeRemoves');
    const tests = uses.filter((o) => o.effect.verb === 'requires' || o.effect.verb === 'consumes');
    const firstGive = gives.length ? gives[0].index : Number.POSITIVE_INFINITY;
    const early = tests.find((t) => t.index < firstGive);
    if (early) {
      const { sheet, faceIndex, top, block } = early.place;
      add('warning', `Le repère « ${landmark.name} » est testé avant d'avoir pu être obtenu.`, sheet, faceIndex, top, block);
    }
    if (gives.length && !tests.length && !elsewhere('landmark', landmark.id, ['requires', 'consumes'])) {
      const { sheet, faceIndex, top, block } = gives[0].place;
      add('warning', `Le repère « ${landmark.name} » est obtenu mais jamais testé.`, sheet, faceIndex, top, block);
    }
  }

  // ---- Campagne : expédition sans retour, écho du hub jamais lu, ressource partagée introuvable dans le hub ----
  if (pack.type === 'expedition' && pack.links.hub?.pack && !pack.sheets.some((s) => s.role === 'return'))
    linkIssue('warning', `Cette expédition part du hub « ${packName(pack.links.hub.pack, pack.links.hub.title)} » mais n'a pas de feuille de retour.`);
  if (campaign && pack.type === 'hub') {
    for (const e of pack.data.expeditions) {
      const exp = otherPack(campaign, e.pack);
      if (exp && !exp.hasReturn) linkIssue('warning', `L'expédition « ${exp.title} » n'a pas de feuille de retour.`);
    }
    // An echo of the hub ticked by an expedition is read by the hub itself, or by any pack of the campaign.
    const others = [...campaign.packs.values()].filter((o) => o.id !== pack.id);
    const readHere = echoReads(pack);
    for (const echo of data.echoes) {
      const key = `${pack.id}/${echo.id}`;
      const ticked = others.some((o) => o.type === 'expedition' && o.effects.some(({ effect: e }) => e.target.kind === 'echo' && e.target.pack === pack.id && e.target.id === echo.id && e.verb !== 'requires'));
      if (ticked && !readHere.has(key) && !others.some((o) => o.echoReads.has(key)))
        issues.push({
          level: 'warning',
          message: `L'écho « ${echo.subject} » est coché par une expédition, mais rien ne le lit dans la campagne (renvoi d'écho ou effet « Requiert »).`,
          where: `Données du pack · Écho « ${echo.subject} »`,
          data: true,
          sheetId: pack.sheets[0]?.id ?? '',
          faceIndex: 0,
        });
    }
  }
  if (campaign && pack.links.hub?.pack) {
    const hub = otherPack(campaign, pack.links.hub.pack);
    if (hub) {
      const obtainable = (id: string) => hub.effects.some(({ effect }) => effect.target.kind === 'resource' && !effect.target.pack && effect.target.id === id && effect.verb !== 'requires' && effect.verb !== 'consumes');
      const reported = new Set<string>();
      for (const { effect, place } of ordered) {
        const t = effect.target;
        if (t.kind !== 'resource' || t.pack !== hub.id || effect.verb !== 'consumes' || reported.has(t.id) || obtainable(t.id)) continue;
        reported.add(t.id);
        const name = hub.data.resources.find((r) => r.id === t.id)?.name ?? '?';
        add('warning', `La ressource partagée « ${name} » est consommée ici, mais rien ne la donne dans « ${hub.title} ».`, place.sheet, place.faceIndex, place.top, place.block);
      }
    }
  }

  // ---- Un recto renvoie à son propre verso ----
  const stepFace = new Map<string, { sheet: Sheet; faceIndex: number }>();
  for (const p of places) if (p.block.type === 'step') stepFace.set(p.block.id, { sheet: p.sheet, faceIndex: p.faceIndex });
  for (const { sheet, faceIndex, top, block } of places) {
    if (sheet.template !== 'single' || faceIndex !== 0) continue;
    for (const rt of richTexts({ ...block, children: undefined } as Block)) {
      for (const item of rt) {
        if (item.type !== 'stepRef') continue;
        const target = stepFace.get(item.ref);
        if (target?.sheet === sheet && target.faceIndex === 1)
          add('warning', `Le recto renvoie à §${numbers.get(item.ref)}, sur son propre verso : le joueur en verra le contenu.`, sheet, faceIndex, top, block);
      }
    }
  }

  // ---- Une ressource peut passer sous zéro sur un chemin possible ----
  // Worst path: only certain gains count; a possible spending happens only
  // when the player has what it takes (« si tu as… »), a certain one always.
  // On a Choix, only when no option can be paid for.
  for (const resource of [...playerResources(data), ...data.resources]) {
    let low = resource.start;
    for (const { item, place } of flow) {
      const next = lowAfter(low, item, resource.id);
      if (next < 0) {
        const { sheet, faceIndex, top, block } = place;
        const cost = Array.isArray(item) ? `chaque option en coûte plus que ce qu'il reste au pire, ${low}` : `${low} au pire, −${low - next}`;
        add('warning', `« ${resource.name} » peut passer sous zéro ici (${cost}).`, sheet, faceIndex, top, block);
        break;
      }
      low = next;
    }
  }

  // ---- Un élément du joueur est introuvable, ne sert pas aux tests, ou manque sur la fiche ----
  const shown = shownElements(pack.characterFlap.faces.flatMap((f) => f.blocks));
  const reported = new Set<string>();
  const needs = (id: string, place: Place, how: 'test' | 'attack' | 'effect') => {
    const { sheet, faceIndex, top, block } = place;
    const element = findElement(data, id);
    const what = how === 'test' ? 'Une balise de test' : how === 'attack' ? "L'attaque du combat" : 'Un effet';
    if (!element) {
      if (how !== 'effect') add('error', id ? `${what} vise un élément supprimé de la fiche du joueur.` : `${what} ne dit pas quel élément du joueur elle utilise : choisis-le (panneau « Éléments du joueur » pour en déclarer un).`, sheet, faceIndex, top, block);
      return;
    }
    if (how !== 'effect' && !element.test) add('error', `${what} vise « ${element.name} », qui ne sert pas aux tests (panneau « Éléments du joueur »).`, sheet, faceIndex, top, block);
    if (how !== 'effect' && /^(all|actor)$/.test(whoOf(id)))
      add('error', `${what} vise « ${element.name} » : choisis plutôt un exemplaire, un emplacement, ou « au choix du joueur ».`, sheet, faceIndex, top, block);
    if (reported.has(baseId(id))) return;
    if (element.absent) add('warning', `« ${element.name} » n'est pas dans la fiche du joueur ouverte : ouvre la campagne de ce pack, ou ajoute-le dans « Éléments du joueur ».`, sheet, faceIndex, top, block);
    else if (!isShown(shown, element)) add('warning', `« ${plainName(element)} » sert ici, mais le rabat personnage ne l'affiche pas : le joueur ne peut pas le noter.`, sheet, faceIndex, top, block);
    if (element.absent || !isShown(shown, element)) reported.add(baseId(id));
    const slot = element.aim && data.player.find((e) => e.id === element.aim!.who);
    if (slot && !element.absent && !shown.has(slot.id) && !reported.has(slot.id)) {
      reported.add(slot.id);
      add('warning', `L'emplacement « ${slot.name} » sert ici, mais le rabat personnage ne l'affiche pas : le joueur ne peut pas dire qui l'occupe.`, sheet, faceIndex, top, block);
    }
  };
  for (const place of places) {
    const { block } = place;
    for (const rt of richTexts({ ...block, children: undefined } as Block)) for (const item of rt) if (item.type === 'test') needs(item.stat, place, 'test');
    if (block.type === 'enemy' && block.params.combat) needs(block.params.combat.stat, place, 'attack');
    for (const e of declaredEffects(block)) if (e.target.kind === 'resource' && !e.target.pack && findElement(data, e.target.id)) needs(e.target.id, place, 'effect');
    const acts = (e: Effect) => e.target.kind === 'resource' && !e.target.pack && whoOf(e.target.id) === 'actor';
    if (declaredEffects(block).some(acts) && !conditionChoices(pack, block.id).some((c) => c.condition))
      add('warning', "Un effet vise celui qui a fait le test ou l'attaque, mais cette étape n'a ni test ni combat.", place.sheet, place.faceIndex, place.top, block);
    if (block.type === 'enemy' && block.params.combat && !enemyOf(block, data).life && groupLife(data))
      add('warning', `Le combat contre « ${block.params.name} » ne dit pas ce que ses coups font perdre : choisis-le dans l'onglet « Effets ».`, place.sheet, place.faceIndex, place.top, block);
  }

  // ---- Un emplacement sans groupe, un groupe vide ----
  const sheetIssue = (level: IssueLevel, message: string) =>
    issues.push({ level, message, where: 'Éléments du joueur', data: true, sheetId: pack.characterFlap.id, faceIndex: 0 });
  for (const e of data.player) {
    if (e.kind === 'slot' && e.group && !data.player.some((g) => g.id === e.group && g.kind === 'group'))
      sheetIssue('error', `L'emplacement « ${e.name} » attend un membre d'un groupe supprimé : choisis un autre groupe, ou un nom libre.`);
    if (e.kind === 'group' && !e.members?.length) sheetIssue('warning', `Le groupe « ${e.name} » n'a aucun élément : ses exemplaires n'ont rien à noter.`);
    if (e.kind === 'group' && !e.copies?.length) sheetIssue('warning', `Le groupe « ${e.name} » n'a aucun exemplaire : ajoute un nom, ou une recrue sans nom.`);
  }

  // ---- Combats et tests déclarés comme effets ----
  for (const { sheet, faceIndex, top, block } of places) {
    if (block.type !== 'enemy') continue;
    const enemy = enemyOf(block, data);
    if (!enemy.attack) add('warning', `Le combat contre « ${enemy.name} » n'est pas déclaré : remplis-le dans l'onglet « Effets » du bloc ennemi.`, sheet, faceIndex, top, block);
    else if (enemy.undeclared.length)
      add('warning', `« ${enemy.name} » : l'intention ${enemy.undeclared.map((r) => `« ${r} »`).join(', ')} n'a pas d'effet déclaré (onglet « Effets »).`, sheet, faceIndex, top, block);
  }
  const steps = new Map(places.filter((p) => p.block.type === 'step').map((p) => [p.block.id, p]));
  for (const test of listTests(pack)) {
    if (!test.stepId || test.success?.length || test.failure?.length) continue;
    const place = steps.get(test.stepId);
    if (place)
      add(
        'warning',
        `Le test ${elementName(test.stat, data)} ND ${test.nd} n'a pas de conséquence déclarée : ajoute dans les effets de l'étape ce qu'il donne en cas de réussite ou coûte en cas d'échec.`,
        place.sheet,
        place.faceIndex,
        place.top,
        place.block,
      );
  }

  return issues;
}

export function countIssues(issues: Issue[]): { errors: number; warnings: number } {
  return { errors: issues.filter((i) => i.level === 'error').length, warnings: issues.filter((i) => i.level === 'warning').length };
}
