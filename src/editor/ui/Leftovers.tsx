/** « À adapter »: what the universe still holds of the one it was copied from (see model/adapt.ts). */
import { useMemo } from 'preact/hooks';
import { leftovers, PLACE_LABELS, type Leftover } from '../../model/adapt';
import type { Pack } from '../../model/types';
import * as actions from '../actions';

function reason(l: Leftover, from: string): string {
  if (l.element) return 'n’est pas sur le rabat : le joueur ne peut pas le noter';
  const missing = l.missing.length ? `parle de ${l.missing.map((m) => `« ${m} »`).join(', ')}, absent de la fiche` : '';
  return [l.same ? `repris de « ${from} »` : '', missing].filter(Boolean).join(' ; ');
}

/** Opens the section of this panel that holds a text. */
function openSection(id: string): void {
  const section = document.getElementById(id) as HTMLDetailsElement | null;
  if (!section) return;
  section.open = true;
  section.scrollIntoView({ block: 'start' });
  section.querySelector('summary')?.focus({ preventScroll: true });
}

function open(l: Leftover): void {
  if (l.element) actions.showPlayer();
  else if (l.blockId) actions.selectBlock(l.blockId);
  else openSection(l.place === 'night' ? 'universe-night' : 'universe-words');
}

export function Leftovers({ pack }: { pack: Pack }) {
  const { universe } = pack.data;
  const list = useMemo(() => leftovers(pack), [pack.data.universe, pack.data.player, pack.characterFlap, pack.creationSheet]);
  const kept = universe.kept ?? [];
  const from = universe.origin?.kind === 'copy' ? universe.origin.name : '';
  const places = [...new Set(list.map((l) => l.place))];
  if (!list.length && !kept.length && !universe.origin) return null;
  return (
    <details class="data-section leftovers">
      <summary>
        À adapter <small>{list.length || 'rien'}</small>
      </summary>
      <p class="muted small">
        {list.length ? 'Ce qui vient encore d’un autre univers, ou manque sur le rabat. Clique sur une ligne pour l’ouvrir. Rien ne t’empêche d’enregistrer ou d’exporter.' : 'Tout est adapté à cet univers.'}
      </p>
      {places.map((place) => (
        <section key={place}>
          <h3>{PLACE_LABELS[place]}</h3>
          <ul>
            {list
              .filter((l) => l.place === place)
              .map((l) => (
                <li key={l.key}>
                  <button type="button" class="leftover" onClick={() => open(l)}>
                    <span>{l.text || l.label}</span>
                    <small>{l.text ? `${l.label} · ` : ''}{reason(l, from)}</small>
                  </button>
                  <button type="button" class="small" onClick={() => actions.updateUniverse({ kept: [...kept, ...l.keep] }, `keep:${l.key}`)}>
                    Garder tel quel
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {kept.length > 0 && (
        <button type="button" class="small" onClick={() => actions.updateUniverse({ kept: [] }, 'keep:none')}>
          Revoir ce que j'ai gardé
        </button>
      )}
    </details>
  );
}
