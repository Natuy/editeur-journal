/** Items of the « @ » and « / » menus, read from the current pack. */
import { refTargets } from '../model/data';
import { listSteps } from '../model/pack';
import { DEFEAT_SYMBOLS, type Inline } from '../model/types';
import { createLandmark } from './actions';
import { publishedEchoes } from './game';
import { inlineToNode } from './richtext-editor';
import { pack } from './store';
import { filterRank, type SuggestItem } from './suggest';

export const STATS = ['Force', 'Agilité', 'Esprit'];

const node = (item: Exclude<Inline, { type: 'text' }>) => inlineToNode(item);

function dataItems(withKind: boolean): SuggestItem[] {
  const p = pack();
  const prefix = withKind ? 'Mot-clé · ' : '';
  return [
    ...refTargets(p.data).map((t) => ({ label: t.name, detail: prefix + t.detail, insert: node({ type: 'keyword', label: t.name, ref: t.ref }) })),
    ...p.data.environments.map((e) => ({
      label: [e.icon, e.name].filter(Boolean).join(' '),
      detail: "Badge d'environnement",
      insert: node({ type: 'env', ref: e.id }),
    })),
    ...listSteps(p).map((s) => ({ label: `§${s.number} ${s.title}`, detail: "Renvoi d'étape", insert: node({ type: 'stepRef', ref: s.id }) })),
    ...p.data.echoes.flatMap((e) =>
      e.outcomes.map((o) => ({
        label: `${e.subject} : ${o}`,
        detail: `Renvoi d'écho · ${p.title}`,
        insert: node({ type: 'echoRef', subject: e.subject, outcome: o, pack: '', ref: e.id }),
      })),
    ),
    ...publishedEchoes().flatMap((e) =>
      e.outcomes.map((o) => ({
        label: `${e.subject} : ${o}`,
        detail: `Renvoi d'écho · ${e.pack}`,
        insert: node({ type: 'echoRef', subject: e.subject, outcome: o, pack: e.pack }),
      })),
    ),
  ];
}

export function suggestItems(char: '@' | '/', query: string): SuggestItem[] {
  const q = query.trim();
  if (char === '@') {
    const items = filterRank(dataItems(false), q);
    if (q && !pack().data.landmarks.some((l) => l.name.toLowerCase() === q.toLowerCase())) {
      items.push({
        label: `Créer le repère « ${q} »`,
        detail: 'Nouveau repère',
        insert: () => {
          const ref = createLandmark(q);
          return node({ type: 'keyword', label: q, ref });
        },
      });
      items.push({ label: `Mot-clé libre « ${q} »`, detail: 'Sans lien avec les données', insert: node({ type: 'keyword', label: q }) });
    }
    return items;
  }
  const nd = Number(q.match(/\d+/)?.[0] ?? 8);
  const words = q.replace(/\d+/g, '').trim();
  const tests = filterRank(
    STATS.map((stat) => ({ label: `Test ${stat} ND ${nd}`, detail: 'Balise de test', insert: node({ type: 'test', stat, nd }) })),
    words,
  );
  const others = filterRank([
    ...dataItems(true),
    ...DEFEAT_SYMBOLS.map((symbol) => ({ label: `0 PV : encart ${symbol}`, detail: 'Badge de défaite', insert: node({ type: 'defeat', symbol }) })),
    ...DEFEAT_SYMBOLS.map((symbol) => ({ label: symbol, detail: "Symbole d'encart", insert: node({ type: 'symbol', symbol }) })),
  ], q);
  return [...tests, ...others];
}
