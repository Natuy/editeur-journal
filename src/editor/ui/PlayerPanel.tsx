/**
 * « Éléments du joueur »: what the character sheet of the campaign is made
 * of. Declared here once, for every pack; the tests, fights, effects and
 * flap components choose among them.
 */
import { useState } from 'preact/hooks';
import { PLAYER_FIELDS } from '../../model/data';
import { countUses, ownContent, PLAYER_KIND_LABELS, shownElements } from '../../model/player';
import type { Pack, PlayerElement, PlayerElementKind } from '../../model/types';
import * as actions from '../actions';
import { useStore } from '../store';
import { FieldEditor, visibleFields } from './Fields';

/** One line on what an element holds: « 4 cases, 1 cochée », « 10 sur 10 ». */
function summary(e: PlayerElement, player: PlayerElement[]): string {
  if (e.kind === 'boxes') return `${e.boxes} case${e.boxes > 1 ? 's' : ''}, ${e.start} cochée${e.start > 1 ? 's' : ''}`;
  if (e.kind === 'check') return e.start ? 'case cochée' : 'case';
  const max = e.kind === 'gauge' && e.maxOf ? player.find((o) => o.id === e.maxOf)?.name : e.max;
  return `${PLAYER_KIND_LABELS[e.kind].toLowerCase()} · ${e.start}${max ? ` sur ${max}` : ''}`;
}

/** Where each element is used: the packs of the campaign, this one as it is now. */
function useUses(pack: Pack): (id: string) => { title: string; count: number }[] {
  const campaign = useStore((s) => s.campaign);
  const packs = campaign ? campaign.entries.map((e, i) => (i === campaign.current ? pack : e.history.present)) : [pack];
  const contents = packs.map((p) => ({ title: p.shortTitle.trim() || p.title, content: ownContent(p) }));
  return (id) => contents.map((c) => ({ title: c.title, count: countUses(c.content, id) })).filter((u) => u.count > 0);
}

function ElementFields({ element, onChange }: { element: PlayerElement; onChange: (patch: Partial<PlayerElement>, field: string) => void }) {
  const values = element as unknown as Record<string, unknown>;
  const shown = visibleFields(PLAYER_FIELDS, values);
  const field = (f: (typeof shown)[number]) => <FieldEditor key={`${f.key}:${f.label}`} field={f} value={values[f.key]} onChange={(v) => onChange({ [f.key]: v }, f.key)} />;
  const rare = shown.filter((f) => f.rare);
  return (
    <>
      {shown.filter((f) => !f.rare).map(field)}
      {rare.length > 0 && (
        <details class="rare-fields">
          <summary>Réglages rares</summary>
          {rare.map(field)}
        </details>
      )}
    </>
  );
}

export function PlayerPanel({ pack }: { pack: Pack }) {
  const { player } = pack.data;
  const [open, setOpen] = useState<string | null>(null);
  const usesOf = useUses(pack);
  const shown = shownElements(pack.characterFlap.faces.flatMap((f) => f.blocks));

  const remove = (e: PlayerElement) => {
    const uses = usesOf(e.id);
    const rules = player.filter((o) => o.maxOf === e.id || o.overflow === e.id).map((o) => o.name);
    const lines = [
      ...uses.map((u) => `${u.title} : ${u.count} fois`),
      ...(rules.length ? [`règles de : ${rules.join(', ')}`] : []),
    ];
    const warning = lines.length ? `\n\nEncore utilisé :\n${lines.map((l) => `• ${l}`).join('\n')}\n\nCes endroits seront signalés dans les contrôles.` : '';
    if (!confirm(`Supprimer « ${e.name} » de la fiche du joueur${shown.has(e.id) ? ' et du rabat personnage' : ''} ? (Ctrl+Z pour annuler)${warning}`)) return;
    actions.removePlayerElement(e.id);
  };
  const move = (i: number, to: number) => {
    const next = [...player];
    next.splice(to, 0, ...next.splice(i, 1));
    actions.updatePlayer(next, 'move');
  };

  return (
    <section class="panel" aria-label="Éléments du joueur">
      <header class="panel-head">
        <h2>Éléments du joueur</h2>
      </header>
      <p class="muted small">
        Ce que ta campagne fait suivre au joueur : des caractéristiques, une coque, un équipage… Déclarés ici une fois, ils se choisissent
        ensuite dans les tests, les combats, les effets et le rabat personnage. Ils sont communs à tous les packs.
      </p>
      {player.map((e, i) => {
        const uses = usesOf(e.id);
        const total = uses.reduce((n, u) => n + u.count, 0);
        return (
          <details class="data-section player-element" key={e.id} open={open === e.id} onToggle={(ev) => ev.currentTarget.open !== (open === e.id) && setOpen(ev.currentTarget.open ? e.id : null)}>
            <summary>
              {e.name || 'Sans nom'} <small>{summary(e, player)}</small>
            </summary>
            {open === e.id && (
              <>
                {e.absent && (
                  <p class="notice-inline">
                    Ce pack l'utilise, mais la fiche du joueur de cette campagne ne le déclare pas.{' '}
                    <button
                      type="button"
                      class="small"
                      onClick={() => {
                        const { absent: _a, ...rest } = e;
                        actions.updatePlayer(player.map((o) => (o === e ? rest : o)), 'adopt');
                      }}
                    >
                      L'ajouter à la fiche
                    </button>
                  </p>
                )}
                <ElementFields element={e} onChange={(patch, field) => actions.updatePlayer(player.map((o) => (o === e ? { ...o, ...patch } : o)), `${e.id}:${field}`)} />
                <p class="muted small">
                  {total ? `Utilisé ${total} fois : ${uses.map((u) => u.title).join(', ')}.` : "Utilisé par aucun pack pour l'instant."}
                  {!shown.has(e.id) && " Le rabat personnage ne l'affiche pas encore."}
                </p>
                <div class="panel-actions">
                  {!shown.has(e.id) && (
                    <button type="button" class="small" onClick={() => actions.placeElement(e.id)}>
                      Placer sur le rabat
                    </button>
                  )}
                  <button type="button" class="icon" title="Monter l'élément" disabled={i === 0} onClick={() => move(i, i - 1)}>
                    ↑
                  </button>
                  <button type="button" class="icon" title="Descendre l'élément" disabled={i === player.length - 1} onClick={() => move(i, i + 1)}>
                    ↓
                  </button>
                  <button type="button" class="small danger" onClick={() => remove(e)}>
                    Supprimer
                  </button>
                </div>
              </>
            )}
          </details>
        );
      })}
      <h3>Ajouter</h3>
      <div class="panel-actions">
        {(Object.keys(PLAYER_KIND_LABELS) as PlayerElementKind[]).map((kind) => (
          <button key={kind} type="button" class="small" onClick={() => setOpen(actions.addPlayerElement(kind))}>
            {PLAYER_KIND_LABELS[kind]}
          </button>
        ))}
      </div>
    </section>
  );
}
