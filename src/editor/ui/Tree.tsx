/** Pack tree: pack, then sheets (drag to reorder), then their faces. */
import { useState } from 'preact/hooks';
import { TEMPLATES } from '../../config/formats';
import { hubGroups, sheetEvent, sheetLabel } from '../../model/pack';
import { DAY_SKELETONS, SKELETON_GROUPS, type SkeletonId } from '../../model/skeletons';
import { numberLabel } from '../../render/context';
import type { Sheet } from '../../model/types';
import * as actions from '../actions';
import { campaignIndexOf, useStore } from '../store';
import { CampaignTree } from './Campaign';

/** Buttons of a sheet's views (faces, or open spreads). */
function ViewButtons({ sheet }: { sheet: Sheet }) {
  const view = useStore((s) => (s.page ? undefined : s.view));
  const overflow = useStore((s) => s.overflow);
  return (
    <ul>
      {actions.viewFaces(sheet.template).map((faces, v) => {
        const bad = faces.some((f) => overflow.get(sheet.faces[f].id)?.fits === false);
        const current = view?.sheetId === sheet.id && view.view === v;
        return (
          <li key={v}>
            <button
              type="button"
              class={`tree-view${current ? ' current' : ''}${bad ? ' bad' : ''}`}
              aria-current={current ? 'page' : undefined}
              onClick={() => actions.showView({ sheetId: sheet.id, view: v })}
            >
              {actions.viewLabel(sheet.template, v)}
              {bad && <span class="dot" title="Une face dépasse" aria-label="dépasse" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One-face sheet shown as a single button (flaps). */
function FlapButton({ sheet, label }: { sheet: Sheet; label: string }) {
  const view = useStore((s) => (s.page ? undefined : s.view));
  const overflow = useStore((s) => s.overflow);
  const current = view?.sheetId === sheet.id;
  const bad = overflow.get(sheet.faces[0].id)?.fits === false;
  return (
    <button
      type="button"
      class={`tree-view tree-flap${current ? ' current' : ''}${bad ? ' bad' : ''}`}
      aria-current={current ? 'page' : undefined}
      onClick={() => actions.showView({ sheetId: sheet.id, view: 0 })}
    >
      {label}
      {bad && <span class="dot" title="Le rabat dépasse" aria-label="dépasse" />}
    </button>
  );
}

/** Pages generated from the pack, in the « Outils » section. */
const TOOLS: { page: 'map' | 'landmarks' | 'balance' | 'checks' | 'text'; label: string; title?: string }[] = [
  { page: 'checks', label: 'Contrôles', title: 'Les problèmes du pack, en continu' },
  { page: 'map', label: 'Carte des étapes', title: 'Ce que chaque étape demande et donne' },
  { page: 'landmarks', label: 'Graphe des repères', title: 'Où chaque repère est obtenu et demandé' },
  { page: 'balance', label: 'Équilibrage', title: 'Chances des tests, combats simulés, ressources jour après jour' },
  { page: 'text', label: 'Texte du pack', title: 'Relire, rechercher et remplacer dans tout le pack (Ctrl+Maj+F)' },
];

/** « double page », or the role of a sheet that is not a day sheet: « retour · double page ». */
function sheetKind(sheet: Sheet): string {
  const pages = TEMPLATES[sheet.template].id === 'double' ? 'double page' : 'simple page';
  return sheet.role === 'return' ? `retour · ${pages}` : sheet.role === 'replacement' ? 'nouvelle feuille' : pages;
}

/**
 * A hub is not read in order: its sheets are grouped by role (Référence,
 * Lieux, Événements), each location with its number, each event with its day.
 */
function HubSheets() {
  const pack = useStore((s) => s.history.present);
  return (
    <div class="tree-groups">
      {hubGroups(pack).map((g) => (
        <section class="tree-group" key={g.role} aria-label={g.label}>
          <h3 class="tree-group-head">{g.label}</h3>
          {g.sheets.length === 0 && <p class="tree-empty">Aucune feuille</p>}
          <ol class="tree-sheets">
            {g.sheets.map((sheet) => {
              const event = sheetEvent(pack, sheet);
              return (
                <li key={sheet.id} class="tree-sheet">
                  <div class="tree-sheet-head">
                    <span>
                      {sheetLabel(pack, sheet)}
                      <small> · {event ? `jour ${event.day}` : TEMPLATES[sheet.template].id === 'double' ? 'double page' : 'simple page'}</small>
                    </span>
                  </div>
                  <ViewButtons sheet={sheet} />
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** « + Feuille de jours »: opens the list of day skeletons, each adding a sheet with its components placed. */
function SkeletonMenu() {
  const [open, setOpen] = useState(false);
  const add = (id: SkeletonId) => {
    setOpen(false);
    actions.addSkeletonSheet(id);
  };
  return (
    <>
      <button
        type="button"
        class="small"
        aria-expanded={open}
        aria-controls="skeleton-menu"
        title="Choisir un squelette de jour : la feuille arrive avec ses composants placés"
        onClick={() => setOpen(!open)}
      >
        + Feuille de jours {open ? '▴' : '▾'}
      </button>
      {open && (
        <div id="skeleton-menu" class="skeleton-menu" role="group" aria-label="Squelettes de jours" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          {SKELETON_GROUPS.map((group) => (
            <section key={group}>
              <h4>{group}</h4>
              <ul>
                {DAY_SKELETONS.filter((skeleton) => skeleton.group === group && !skeleton.variantOf).map((skeleton) => (
                  <li key={skeleton.id}>
                    <button
                      type="button"
                      class="skeleton-item"
                      onClick={() => add(skeleton.id)}
                    >
                      <strong>{skeleton.label}</strong>
                      <small>{skeleton.description}</small>
                    </button>
                    {DAY_SKELETONS.filter((variant) => variant.variantOf === skeleton.id).map((variant) => (
                      <button key={variant.id} type="button" class="skeleton-item variant" onClick={() => add(variant.id)}>
                        <strong>Variante : {variant.label.toLowerCase()}</strong>
                        <small>{variant.description}</small>
                      </button>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** Buttons adding the sheets the pack's type offers. */
function AddSheets() {
  const type = useStore((s) => s.history.present.type);
  return (
    <div class="tree-add">
      {type === 'hub' ? (
        <>
          <button type="button" class="small" onClick={actions.addLocationSheet}>
            + Lieu
          </button>
          <button type="button" class="small" onClick={actions.addEventSheet}>
            + Événement
          </button>
          <button type="button" class="small" onClick={() => actions.addSheet('single', 'reference')}>
            + Référence simple
          </button>
          <button type="button" class="small" onClick={() => actions.addSheet('double', 'reference')}>
            + Référence double
          </button>
        </>
      ) : (
        <>
          <SkeletonMenu />
          {type === 'expedition' && (
            <>
              <button type="button" class="small" title="Feuille double page jouée de retour au hub" onClick={() => actions.addReturnSheet()}>
                + Retour
              </button>
              <button
                type="button"
                class="small"
                title="Nouvelle feuille d'un lieu du hub, qui remplace l'ancienne au retour : pour les expéditions qui bouleversent un lieu"
                onClick={() => actions.addSheet('single', 'replacement')}
              >
                + Remplacement
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function Tree() {
  const pack = useStore((s) => s.history.present);
  const view = useStore((s) => s.view);
  const dataPanel = useStore((s) => s.dataPanel);
  const page = useStore((s) => s.page);
  const toolsOpen = useStore((s) => s.toolsOpen);
  const selected = useStore((s) => s.selectedBlockId);
  const campaign = useStore((s) => campaignIndexOf(s));
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const hub = pack.type === 'hub';

  return (
    <nav class="tree" aria-label="Arborescence du pack">
      <CampaignTree />
      <button type="button" class={`tree-pack${view || dataPanel || page ? '' : ' current'}`} onClick={actions.showPack}>
        <small>{numberLabel(pack, campaign)}</small>
        {pack.title || 'Sans titre'}
      </button>
      <button type="button" class={`tree-data${dataPanel && !selected && !page ? ' current' : ''}`} onClick={actions.showData}>
        Données du pack
        <small>
          {pack.data.landmarks.length} repères · {pack.data.quests.length} quêtes
        </small>
      </button>
      <details class="tree-tools" open={toolsOpen} onToggle={(e) => actions.setToolsOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>
          Outils
          {page && page !== 'play' && <small> · {TOOLS.find((t) => t.page === page)?.label}</small>}
        </summary>
        <div class="tree-pages">
          {TOOLS.map((t) => (
            <button key={t.page} type="button" class={`tree-page${page === t.page ? ' current' : ''}`} title={t.title} onClick={() => actions.showPage(t.page)}>
              {t.label}
            </button>
          ))}
        </div>
      </details>
      <div class="tree-folder">
        <div class="tree-sheet-head">
          <span>
            {hub ? 'Chemise de hub' : 'Chemise'} <small>· 4 faces à rôle fixe</small>
          </span>
        </div>
        <ViewButtons sheet={pack.folder} />
      </div>
      {hub && <HubSheets />}
      <ol class="tree-sheets" hidden={hub}>
        {(hub ? [] : pack.sheets).map((sheet, index) => {
          return (
            <li
              key={sheet.id}
              class={`tree-sheet${dragged === sheet.id ? ' dragging' : ''}${dropIndex === index && dragged !== sheet.id ? ' drop-before' : ''}`}
              draggable
              onDragStart={(e) => {
                setDragged(sheet.id);
                e.dataTransfer?.setData('text/plain', sheet.id);
              }}
              onDragEnd={() => {
                setDragged(null);
                setDropIndex(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDropIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragged) {
                  const from = pack.sheets.findIndex((s) => s.id === dragged);
                  actions.moveSheet(dragged, from < index ? index - 1 : index);
                }
                setDragged(null);
                setDropIndex(null);
              }}
            >
              <div class="tree-sheet-head" title="Glisser pour réordonner">
                <span class="grip" aria-hidden="true">⋮⋮</span>
                <span>
                  {sheetLabel(pack, sheet)}
                  <small> · {sheetKind(sheet)}</small>
                </span>
              </div>
              <ViewButtons sheet={sheet} />
            </li>
          );
        })}
        <li
          class={`tree-end${dropIndex === pack.sheets.length ? ' drop-before' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDropIndex(pack.sheets.length);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragged) actions.moveSheet(dragged, pack.sheets.length - 1);
            setDragged(null);
            setDropIndex(null);
          }}
        />
      </ol>
      <FlapButton sheet={pack.questFlap} label="Rabat quêtes" />
      <section class="tree-common" aria-label="Commun à tous les packs">
        <h3 class="tree-group-head">Commun à tous les packs</h3>
        <FlapButton sheet={pack.characterFlap} label="Rabat personnage" />
        <div class="tree-sheet">
          <div class="tree-sheet-head">
            <span>
              Création<small> · simple page</small>
            </span>
          </div>
          <ViewButtons sheet={pack.creationSheet} />
        </div>
      </section>
      <AddSheets />
    </nav>
  );
}
