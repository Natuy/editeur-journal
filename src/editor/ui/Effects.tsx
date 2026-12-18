/** « Effets » tab: what a step (or consequences, or night) gives, consumes or requires. */
import { EFFECT_TARGET_LABELS, EFFECT_VERB_LABELS, EFFECT_VERB_SYMBOLS, effectTargetName, effectTargets } from '../../model/data';
import { proposedEffects, readChecks } from '../../model/effects';
import { EFFECT_VERBS, type Block, type Effect, type EffectTargetKind, type Pack } from '../../model/types';
import * as actions from '../actions';

const targetKey = (t: Effect['target']) => `${t.kind}|${t.id}|${t.outcome ?? ''}`;

function parseTarget(key: string): Effect['target'] {
  const [kind, id, outcome] = key.split('|');
  return outcome ? { kind: kind as EffectTargetKind, id, outcome } : { kind: kind as EffectTargetKind, id };
}

export function EffectsEditor({ block, pack }: { block: Block; pack: Pack }) {
  const effects = block.effects ?? [];
  const targets = effectTargets(pack);
  const groups = [...new Set(targets.map((t) => t.kind))];
  const set = (next: Effect[], field: string) => actions.setEffects(block.id, next, field);
  const update = (i: number, patch: Partial<Effect>) => set(effects.map((e, j) => (j === i ? { ...e, ...patch } : e)), `${i}`);
  const proposals = proposedEffects(block);
  const checks = readChecks(block);

  return (
    <div class="effects">
      <p class="muted small">
        Le texte reste libre : ces effets servent aux contrôles de cohérence et à la carte des étapes. Symboles : + donne, − consomme, si
        requiert, ± donne puis peut retirer.
      </p>
      {effects.map((e, i) => (
        <div class="effect" key={i}>
          <span class="effect-symbol" aria-hidden="true">
            {EFFECT_VERB_SYMBOLS[e.verb]}
          </span>
          <select aria-label="Verbe" value={e.verb} onChange={(ev) => update(i, { verb: ev.currentTarget.value as Effect['verb'] })}>
            {EFFECT_VERBS.map((v) => (
              <option key={v} value={v}>
                {EFFECT_VERB_LABELS[v]}
              </option>
            ))}
          </select>
          <select aria-label="Élément" value={targetKey(e.target)} onChange={(ev) => update(i, { target: parseTarget(ev.currentTarget.value) })}>
            {!effectTargetName(pack, e.target) && <option value={targetKey(e.target)}>Élément supprimé</option>}
            {groups.map((g) => (
              <optgroup key={g} label={EFFECT_TARGET_LABELS[g]}>
                {targets
                  .filter((t) => t.kind === g)
                  .map((t) => (
                    <option key={targetKey(t)} value={targetKey(t)}>
                      {t.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <input
            aria-label="Quantité"
            placeholder={e.target.kind === 'landmark' ? '—' : 'Quantité'}
            value={e.quantity}
            onInput={(ev) => update(i, { quantity: ev.currentTarget.value })}
          />
          <select aria-label="Certitude" value={e.certainty} onChange={(ev) => update(i, { certainty: ev.currentTarget.value as Effect['certainty'] })}>
            <option value="always">Toujours</option>
            <option value="possible">Possible</option>
          </select>
          <button type="button" class="icon" title="Supprimer l'effet" onClick={() => set(effects.filter((_, j) => j !== i), 'remove')}>
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        class="small"
        disabled={targets.length === 0}
        onClick={() => set([...effects, clean({ verb: 'gives', target: targets[0], quantity: '', certainty: 'always' })], 'add')}
      >
        Ajouter un effet
      </button>
      {targets.length === 0 && <p class="muted small">Déclare d'abord des éléments dans « Données du pack ».</p>}
      {proposals.length > 0 && (
        <div class="proposals">
          <h3>Mots-clés sans effet</h3>
          {proposals.map((p) => (
            <button type="button" class="small" key={targetKey(p.target)} onClick={() => set([...effects, p], 'add')}>
              + {EFFECT_VERB_LABELS[p.verb]} : {effectTargetName(pack, p.target) ?? '?'}
            </button>
          ))}
        </div>
      )}
      {checks.length > 0 && (
        <p class="muted small">
          Lu dans le texte, sans rien déclarer : {checks.join(', ')}.
        </p>
      )}
    </div>
  );
}

/** Keeps only the fields of an effect target (the picker items carry a name). */
function clean(e: Effect): Effect {
  const { kind, id, outcome } = e.target;
  return { ...e, target: outcome ? { kind, id, outcome } : { kind, id } };
}
