/** « Effets » tab: what a step (or consequences, or night) gives, consumes or requires. */
import { conditionChoices, conditionLabel, conditionValue } from '../../model/balance';
import { EFFECT_TARGET_LABELS, EFFECT_VERB_LABELS, EFFECT_VERB_SYMBOLS, effectTargetName, effectTargets } from '../../model/data';
import { proposedEffects, readChecks } from '../../model/effects';
import { EFFECT_VERBS, type Block, type Effect, type EffectTargetKind, type Pack } from '../../model/types';
import * as actions from '../actions';
import { campaignIndexOf, useStore } from '../store';
import { CombatEditor } from './CombatEditor';

const targetKey = (t: Effect['target']) => `${t.kind}|${t.id}|${t.outcome ?? ''}|${t.pack ?? ''}`;

function parseTarget(key: string): Effect['target'] {
  const [kind, id, outcome, pack] = key.split('|');
  const target: Effect['target'] = { kind: kind as EffectTargetKind, id };
  if (outcome) target.outcome = outcome;
  if (pack) target.pack = pack;
  return target;
}

export function EffectsEditor({ block, pack }: { block: Block; pack: Pack }) {
  const effects = block.effects ?? [];
  const campaign = useStore((s) => campaignIndexOf(s));
  const targets = effectTargets(pack, campaign);
  // One group per kind, then one per kind and other pack of the campaign.
  const groupOf = (t: { kind: EffectTargetKind; pack?: string }) => `${t.kind}|${t.pack ?? ''}`;
  const groups = [...new Set(targets.map(groupOf))];
  const groupLabel = (g: string) => {
    const [kind, other] = g.split('|');
    const label = EFFECT_TARGET_LABELS[kind as EffectTargetKind];
    return other ? `${label} · ${campaign?.packs.get(other)?.shortTitle ?? 'autre pack'}` : label;
  };
  const set = (next: Effect[], field: string) => actions.setEffects(block.id, next, field);
  const update = (i: number, patch: Partial<Effect>) => set(effects.map((e, j) => (j === i ? { ...e, ...patch } : e)), `${i}`);
  const choices = conditionChoices(pack, block.id);
  /** Sets the « Certitude » menu: a condition makes the effect possible. */
  const setCertainty = (i: number, value: string) => {
    const choice = choices.find((c) => c.value === value);
    if (!choice) return;
    const { condition: _old, ...rest } = effects[i];
    const next: Effect = choice.condition ? { ...rest, certainty: 'possible', condition: choice.condition } : { ...rest, certainty: value as Effect['certainty'] };
    set(effects.map((e, j) => (j === i ? next : e)), `${i}`);
  };
  const proposals = proposedEffects(block);
  const checks = readChecks(block);

  return (
    <div class="effects">
      {block.type === 'enemy' && <CombatEditor block={block} pack={pack} />}
      {block.type === 'enemy' && <h3 class="effects-title">Autres effets</h3>}
      <p class="muted small">
        Le texte reste libre : ces effets servent aux contrôles de cohérence, à la carte des étapes et à l'équilibrage. Symboles : + donne, −
        consomme, si requiert, ± donne puis peut retirer. La conséquence d'un test ou d'un combat de l'étape se déclare avec la condition
        « Si réussite », « Si échec », « Si victoire » ou « Si défaite ».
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
            {!targets.some((t) => targetKey(t) === targetKey(e.target)) && (
              <option value={targetKey(e.target)}>{effectTargetName(pack, e.target, campaign) ?? 'Élément supprimé'}</option>
            )}
            {groups.map((g) => (
              <optgroup key={g} label={groupLabel(g)}>
                {targets
                  .filter((t) => groupOf(t) === g)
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
          <select aria-label="Certitude ou condition" value={conditionValue(e)} onChange={(ev) => setCertainty(i, ev.currentTarget.value)}>
            {e.condition && !choices.some((c) => c.value === conditionValue(e)) && (
              <option value={conditionValue(e)}>{conditionLabel(pack, e.condition)} (absent de l'étape)</option>
            )}
            {choices.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <label class="effect-approx" title="L'effet ne représente pas complètement ce qui a lieu : l'équilibrage le rappellera partout où il compte">
            <input
              type="checkbox"
              checked={!!e.approximate}
              onChange={(ev) => {
                const { approximate: _a, ...rest } = effects[i];
                set(effects.map((x, j) => (j === i ? (ev.currentTarget.checked ? { ...rest, approximate: true } : rest) : x)), `${i}.approx`);
              }}
            />{' '}
            Approximatif : ne dit pas tout ce qui a lieu
          </label>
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
              + {EFFECT_VERB_LABELS[p.verb]} : {effectTargetName(pack, p.target, campaign) ?? '?'}
            </button>
          ))}
        </div>
      )}
      {checks.length > 0 && (
        <p class="muted small">
          Tests et combats lus dans le texte : {checks.join(', ')}. Déclare leurs conséquences avec les conditions « Si réussite », « Si échec »,
          « Si victoire » ou « Si défaite ».
        </p>
      )}
    </div>
  );
}

/** Keeps only the fields of an effect target (the picker items carry a name). */
function clean(e: Effect): Effect {
  return { ...e, target: parseTarget(targetKey(e.target)) };
}
