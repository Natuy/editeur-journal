/**
 * « Éléments du joueur »: what the character sheet of the campaign is made
 * of. Declared here once, for every pack; the tests, fights, effects and
 * flap components choose among them.
 */
import { useState } from 'preact/hooks';
import type { Field } from '../../model/catalog';
import { memberFields, PLAYER_FIELDS } from '../../model/data';
import { copyName, countUses, freeName, groupCopy, ownContent, PLAYER_KIND_LABELS, playerElement, shownElements } from '../../model/player';
import type { GroupCopy, Pack, PlayerElement, PlayerElementKind } from '../../model/types';
import * as actions from '../actions';
import { useStore } from '../store';
import { FieldEditor, visibleFields } from './Fields';

/** One line on what an element holds: « 4 cases, 1 cochée », « 10 sur 10 ». */
function summary(e: PlayerElement, player: PlayerElement[]): string {
  if (e.kind === 'boxes') return `${e.boxes} case${e.boxes > 1 ? 's' : ''}, ${e.start} cochée${e.start > 1 ? 's' : ''}`;
  if (e.kind === 'group') return `groupe · ${(e.copies ?? []).map((c) => copyName(e, c)).join(', ') || 'aucun exemplaire'}`;
  if (e.kind === 'slot') return `emplacement · ${e.group ? (player.find((g) => g.id === e.group)?.name ?? 'groupe supprimé') : 'nom libre'}`;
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

type Change = (patch: Partial<PlayerElement>, field: string) => void;

function ElementFields({ element, fields, onChange }: { element: PlayerElement; fields: Field[]; onChange: Change }) {
  const values = element as unknown as Record<string, unknown>;
  const shown = visibleFields(fields, values);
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

type Uses = (id: string) => { title: string; count: number }[];

/** Asks before removing something the packs still point to. */
function confirmRemoval(what: string, uses: { title: string; count: number }[]): boolean {
  if (!uses.length) return true;
  return confirm(`Supprimer ${what} ? (Ctrl+Z pour annuler)\n\nEncore utilisé :\n${uses.map((u) => `• ${u.title} : ${u.count} fois`).join('\n')}\n\nCes endroits seront signalés dans les contrôles.`);
}

const MEMBER_KINDS: PlayerElementKind[] = ['value', 'gauge', 'boxes', 'check'];

/** What each copy of a group holds, then the copies with the values they start with. */
function GroupFields({ group, pack, usesOf, onChange }: { group: PlayerElement; pack: Pack; usesOf: Uses; onChange: Change }) {
  const [open, setOpen] = useState<string | null>(null);
  const members = group.members ?? [];
  const copies = group.copies ?? [];
  const setMember = (m: PlayerElement, patch: Partial<PlayerElement>, field: string) => onChange({ members: members.map((o) => (o === m ? { ...o, ...patch } : o)) }, `${m.id}:${field}`);
  const setCopy = (c: GroupCopy, patch: Partial<GroupCopy>, field: string) => onChange({ copies: copies.map((o) => (o === c ? { ...o, ...patch } : o)) }, `${c.id}:${field}`);
  const setStart = (c: GroupCopy, m: PlayerElement, value: number) => {
    const { [m.id]: _old, ...rest } = c.starts;
    setCopy(c, { starts: value === m.start ? rest : { ...rest, [m.id]: value } }, m.id);
  };
  const addCopy = (name: string) => {
    const copy = groupCopy(name);
    onChange({ copies: [...copies, copy] }, `add:${copy.id}`);
  };
  const removeMember = (m: PlayerElement) => {
    if (!confirmRemoval(`« ${m.name} » de chaque exemplaire`, usesOf(m.id))) return;
    onChange(
      {
        members: members.filter((o) => o !== m).map((o) => (o.maxOf === m.id || o.overflow === m.id ? { ...o, maxOf: o.maxOf === m.id ? '' : o.maxOf, overflow: o.overflow === m.id ? '' : o.overflow } : o)),
        copies: copies.map((c) => ({ ...c, starts: Object.fromEntries(Object.entries(c.starts).filter(([id]) => id !== m.id)) })),
      },
      `remove:${m.id}`,
    );
  };
  return (
    <>
      <h3>Ce que chaque exemplaire a</h3>
      {members.map((m) => (
        <details class="data-section player-element" key={m.id} open={open === m.id} onToggle={(ev) => ev.currentTarget.open !== (open === m.id) && setOpen(ev.currentTarget.open ? m.id : null)}>
          <summary>
            {m.name || 'Sans nom'} <small>{summary(m, [...members, ...pack.data.player])}</small>
          </summary>
          {open === m.id && (
            <>
              <ElementFields element={m} fields={memberFields(group, m, pack.data)} onChange={(patch, field) => setMember(m, patch, field)} />
              <div class="panel-actions">
                <button type="button" class="small danger" onClick={() => removeMember(m)}>
                  Supprimer
                </button>
              </div>
            </>
          )}
        </details>
      ))}
      <div class="panel-actions">
        {MEMBER_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            class="small"
            onClick={() => {
              const m = playerElement(kind, freeName(members, PLAYER_KIND_LABELS[kind]), kind === 'gauge' ? { max: 10, start: 10 } : {});
              onChange({ members: [...members, m] }, `add:${m.id}`);
              setOpen(m.id);
            }}
          >
            + {PLAYER_KIND_LABELS[kind]}
          </button>
        ))}
      </div>

      <h3>Exemplaires</h3>
      <p class="muted small">Un exemplaire sans nom est une recrue : le joueur écrit son nom sur la ligne vide.</p>
      {copies.map((c) => (
        <fieldset class="field list-field" key={c.id}>
          <legend>{copyName(group, c)}</legend>
          <TextInput label="Nom (vide : une recrue)" value={c.name} onChange={(name) => setCopy(c, { name }, 'name')} />
          <div class="copy-starts">
            {members.map((m) => (
              <label key={m.id}>
                {m.name}
                {m.kind === 'boxes' ? ' (cochées)' : ''}
                {m.kind === 'check' ? (
                  <input type="checkbox" checked={(c.starts[m.id] ?? m.start) > 0} onChange={(e) => setStart(c, m, e.currentTarget.checked ? 1 : 0)} />
                ) : (
                  <input
                    type="number"
                    min={0}
                    max={m.kind === 'boxes' ? m.boxes : (m.max ?? 999)}
                    value={c.starts[m.id] ?? m.start}
                    onInput={(e) => Number.isFinite(e.currentTarget.valueAsNumber) && setStart(c, m, Math.max(0, e.currentTarget.valueAsNumber))}
                  />
                )}
              </label>
            ))}
          </div>
          <div class="panel-actions">
            <button
              type="button"
              class="small danger"
              onClick={() => confirmRemoval(`« ${copyName(group, c)} »`, usesOf(c.id)) && onChange({ copies: copies.filter((o) => o !== c) }, `remove:${c.id}`)}
            >
              Supprimer
            </button>
          </div>
        </fieldset>
      ))}
      <div class="panel-actions">
        <button type="button" class="small" onClick={() => addCopy(freeName(copies, 'Nouveau membre'))}>
          + Exemplaire nommé
        </button>
        <button type="button" class="small" onClick={() => addCopy('')}>
          + Recrue sans nom
        </button>
      </div>
    </>
  );
}

function TextInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <FieldEditor field={{ kind: 'text', key: 'name', label }} value={value} onChange={(v) => onChange(String(v))} />;
}

/** Who holds a slot at the start. */
function HolderField({ slot, player, onChange }: { slot: PlayerElement; player: PlayerElement[]; onChange: Change }) {
  const group = player.find((g) => g.id === slot.group && g.kind === 'group');
  if (!group) return null;
  const options = [{ value: '', label: 'Personne : le joueur l’écrit' }, ...(group.copies ?? []).map((c) => ({ value: c.id, label: copyName(group, c) }))];
  return <FieldEditor field={{ kind: 'select', key: 'holder', label: 'Occupé au départ par', options }} value={slot.holder ?? ''} onChange={(v) => onChange({ holder: String(v) }, 'holder')} />;
}

export function PlayerPanel({ pack }: { pack: Pack }) {
  const { player } = pack.data;
  const [open, setOpen] = useState<string | null>(null);
  const usesOf = useUses(pack);
  const shown = shownElements(pack.characterFlap.faces.flatMap((f) => f.blocks));

  // A group is used through its elements.
  const usesIn = (e: PlayerElement) => {
    const byPack = new Map<string, number>();
    for (const id of [e.id, ...(e.members ?? []).map((m) => m.id)]) for (const u of usesOf(id)) byPack.set(u.title, (byPack.get(u.title) ?? 0) + u.count);
    return [...byPack].map(([title, count]) => ({ title, count }));
  };
  const remove = (e: PlayerElement) => {
    const uses = usesIn(e);
    const rules = player
      .flatMap((o) => [o, ...(o.members ?? [])])
      .filter((o) => o.maxOf === e.id || o.overflow === e.id || (e.kind === 'group' && o.group === e.id))
      .map((o) => o.name);
    const lines = [
      ...uses.map((u) => `${u.title} : ${u.count} fois`),
      ...(rules.length ? [`${e.kind === 'group' ? 'emplacements' : 'règles de'} : ${rules.join(', ')}`] : []),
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
        const uses = usesIn(e);
        const change: Change = (patch, field) => actions.updatePlayer(player.map((o) => (o === e ? { ...o, ...patch } : o)), `${e.id}:${field}`);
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
                <ElementFields element={e} fields={PLAYER_FIELDS} onChange={change} />
                {e.kind === 'slot' && <HolderField slot={e} player={player} onChange={change} />}
                {e.kind === 'group' && <GroupFields group={e} pack={pack} usesOf={usesOf} onChange={change} />}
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
