/** « Effets » tab: what a step (or consequences, or night) gives, consumes or requires. */
import { EFFECT_TYPES } from '../../model/catalog';
import { conditionChoices, conditionLabel, conditionValue, effectSummary, enemiesAfter, enemyOf } from '../../model/balance';
import { EFFECT_TARGET_LABELS, EFFECT_VERB_LABELS, EFFECT_VERB_SYMBOLS, effectTargetName, effectTargets } from '../../model/data';
import { declaredEffects, optionName, readChecks } from '../../model/effects';
import { compareEffects, differenceKey, effectSentences } from '../../model/effectText';
import { findBlock } from '../../model/pack';
import { aimAt, whoOf } from '../../model/player';
import { toPlain } from '../../model/richtext';
import { EFFECT_VERBS, type Block, type BlockOf, type Effect, type EffectTargetKind, type Pack } from '../../model/types';
import * as actions from '../actions';
import { campaignIndexOf, useStore } from '../store';
import { CombatEditor, FightLinkSelect } from './CombatEditor';
import { DeclareElement, WhoSelect } from './ElementSelect';

/** An element of a group is listed once, « au choix »: a second menu says who. */
const listedKey = (t: Effect['target']) => targetKey(whoOf(t.id) ? { ...t, id: aimAt(t.id, 'any') } : t);
const targetKey = (t: Effect['target']) => `${t.kind}|${t.id}|${t.outcome ?? ''}|${t.pack ?? ''}`;

function parseTarget(key: string): Effect['target'] {
  const [kind, id, outcome, pack] = key.split('|');
  const target: Effect['target'] = { kind: kind as EffectTargetKind, id };
  if (outcome) target.outcome = outcome;
  if (pack) target.pack = pack;
  return target;
}

/** Editable list of effects: those of a block, or of one option of a Choix. `set` receives the new list and the field changed. */
function EffectList(props: { effects: Effect[]; blockId: string; pack: Pack; set: (next: Effect[], field: string) => void }) {
  const { effects, blockId, pack, set } = props;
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
  const update = (i: number, patch: Partial<Effect>) => set(effects.map((e, j) => (j === i ? { ...e, ...patch } : e)), `${i}`);
  const choices = conditionChoices(pack, blockId);
  /** Sets the « Certitude » menu: a condition makes the effect possible. */
  const setCertainty = (i: number, value: string) => {
    const choice = choices.find((c) => c.value === value);
    if (!choice) return;
    const { condition: _old, ...rest } = effects[i];
    const next: Effect = choice.condition ? { ...rest, certainty: 'possible', condition: choice.condition } : { ...rest, certainty: value as Effect['certainty'] };
    set(effects.map((e, j) => (j === i ? next : e)), `${i}`);
  };

  return (
    <>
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
          <select aria-label="Élément" value={listedKey(e.target)} onChange={(ev) => update(i, { target: parseTarget(ev.currentTarget.value) })}>
            {!targets.some((t) => targetKey(t) === listedKey(e.target)) && (
              <option value={listedKey(e.target)}>{effectTargetName(pack, e.target, campaign) ?? 'Élément supprimé'}</option>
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
          {e.target.kind === 'resource' && <WhoSelect data={pack.data} use="effect" value={e.target.id} onChange={(id) => update(i, { target: { ...e.target, id } })} />}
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
      {!pack.data.player.some((e) => !e.absent) && <DeclareElement>La fiche du joueur est vide : aucun effet ne peut encore la changer.</DeclareElement>}
    </>
  );
}

/**
 * The text and the effects of a block (or of one option), side by side: what
 * the text says and is not declared, the quantities that differ, and what is
 * declared and missing from the text. One click brings either up to date.
 * `only`: shown under the text of that block, for what this text says.
 */
export function TextLink({ holder, option, pack, only, title }: { holder: Block; option?: number; pack: Pack; only?: string; title?: string }) {
  const campaign = useStore((s) => campaignIndexOf(s));
  const found = compareEffects(pack, holder, option, campaign);
  const effects = actions.effectsAt(holder.id, option);
  const toDeclare = found.toDeclare.filter((m) => !only || m.blockId === only);
  const differing = found.differing.filter((d) => !only || d.mention.blockId === only);
  const toWrite = only ? [] : found.toWrite.map((i) => effects[i]);
  // Those set aside are recalled in the « Effets » tab only.
  const aside = only ? 0 : found.dismissed;
  if (!toDeclare.length && !differing.length && !toWrite.length && !aside) return null;
  const Dismiss = ({ of }: { of: string }) => (
    <button type="button" class="icon proposals-dismiss" title="Laisser tel quel : ne plus le proposer" aria-label="Ne plus proposer" onClick={() => actions.dismissDifference(holder.id, option, of)}>
      ×
    </button>
  );
  const name = (e: Effect) => effectTargetName(pack, e.target, campaign) ?? '?';
  const label = (e: Effect) =>
    `${EFFECT_VERB_LABELS[e.verb]} : ${e.quantity ? `${e.quantity} ` : ''}${name(e)}${e.condition ? ` · ${conditionLabel(pack, e.condition)}` : ''}`;
  const declare = (added: Effect[]) => actions.declareEffects(holder.id, option, [...effects, ...added]);
  return (
    <div class="proposals">
      {title && <h3>{title}</h3>}
      {toDeclare.length > 0 && (
        <>
          <h3>Lu dans le texte, pas encore déclaré</h3>
          {toDeclare.map((m, i) => (
            <div class="proposal" key={i}>
              <button type="button" class="small" title="Ajouter cet effet, à vérifier ensuite dans la liste" onClick={() => declare([m.effect])}>
                + {label(m.effect)}
              </button>
              <Dismiss of={differenceKey('declare', m.effect)} />
            </div>
          ))}
          {toDeclare.length > 1 && (
            <button type="button" class="small proposals-all" onClick={() => declare(toDeclare.map((m) => m.effect))}>
              Tout déclarer ({toDeclare.length})
            </button>
          )}
        </>
      )}
      {differing.map(({ index, mention }) => {
        const declared = effects[index].quantity.trim();
        return (
          <p class="proposals-differ" key={index}>
            <b>{name(mention.effect)}</b> : le texte dit {mention.effect.quantity}, l'effet {declared || 'ne le précise pas'}.{' '}
            <button
              type="button"
              class="small"
              onClick={() => actions.declareEffects(holder.id, option, effects.map((e, j) => (j === index ? { ...e, quantity: mention.effect.quantity } : e)))}
            >
              Mettre {mention.effect.quantity} dans l'effet
            </button>
            {declared && mention.at && (
              <button type="button" class="small" onClick={() => actions.correctTextQuantity(mention.at!, declared)}>
                Mettre {declared.replace(/^[+−-]/, '')} dans le texte
              </button>
            )}
            <Dismiss of={differenceKey('differ', mention.effect, effects[index].quantity)} />
          </p>
        );
      })}
      {toWrite.length > 0 && (
        <>
          <h3>Déclaré, mais absent du texte</h3>
          {effectSentences(pack, toWrite, campaign).map(({ text, effects: said }, i) => (
            <div class="proposal" key={i}>
              <button type="button" class="small" title="Ajouter cette phrase à la fin du texte, à reformuler ensuite" onClick={() => actions.writeEffectsInText(holder.id, option, said)}>
                Écrire : « {toPlain(text)} »
              </button>
              {said.length === 1 && <Dismiss of={differenceKey('write', said[0])} />}
            </div>
          ))}
        </>
      )}
      {aside > 0 && (
        <p class="muted small">
          {aside} proposition{aside > 1 ? 's' : ''} écartée{aside > 1 ? 's' : ''}.{' '}
          <button type="button" class="link" onClick={() => actions.dismissDifference(holder.id, option)}>
            Montrer de nouveau
          </button>
        </p>
      )}
    </div>
  );
}

/** The same under the parameters of a block, where the author writes: its own texts, or those of the step that holds it. */
export function TextLinkOfBlock({ block, pack }: { block: Block; pack: Pack }) {
  if (block.type === 'choice')
    return (
      <>
        {block.params.options.map((_, i) => (
          <TextLink key={i} holder={block} option={i} pack={pack} title={`Option ${i + 1} · ${optionName(block, i)}`} />
        ))}
      </>
    );
  let holder: Block | undefined = block;
  while (holder && !EFFECT_TYPES.includes(holder.type)) holder = findBlock(pack, holder.id)?.parent;
  return holder ? <TextLink holder={holder} pack={pack} only={holder.id === block.id ? undefined : block.id} /> : null;
}

/** « Effets » of a Choix: one list per option, since the player picks only one. */
function ChoiceEffects({ block, pack }: { block: BlockOf<'choice'>; pack: Pack }) {
  const step = findBlock(pack, block.id)?.parent;
  const stepEffects = step?.effects ?? [];
  const enemies = enemiesAfter(pack, block.id);
  return (
    <div class="effects">
      <p class="muted small">
        Le joueur ne choisit qu'une option : déclare ici ce que chacune donne, consomme ou requiert, y compris ce qu'un encart de conséquences
        révèle plus tard. « Toujours » veut dire : chaque fois que cette option est choisie. Ce qui ne dépend pas du choix se déclare sur l'étape.
      </p>
      {block.params.options.map((option, i) => (
        <section class="option-effects" key={i} aria-label={`Effets de l'option ${i + 1}`}>
          <h3 class="effects-title">
            Option {i + 1} · {optionName(block, i)}
          </h3>
          <EffectList
            effects={option.effects ?? []}
            blockId={block.id}
            pack={pack}
            set={(next, field) => actions.setOptionEffects(block.id, i, next, field)}
          />
          <TextLink holder={block} option={i} pack={pack} />
          {enemies.map((e) => (
            <FightLinkSelect pack={pack} key={e.id} choice={block} index={i} enemy={e.id} label={`« ${enemyOf(e, pack.data).name} »`} />
          ))}
          {stepEffects.length > 0 && (
            <select
              class="option-move"
              aria-label={`Déplacer un effet de l'étape vers l'option ${i + 1}`}
              value=""
              onChange={(e) => {
                const at = e.currentTarget.value;
                e.currentTarget.value = '';
                if (at) actions.moveEffectToOption(block.id, i, Number(at));
              }}
            >
              <option value="">Déplacer ici un effet de l'étape…</option>
              {stepEffects.map((e, j) => (
                <option key={j} value={j}>
                  {effectSummary(pack, e)}
                </option>
              ))}
            </select>
          )}
        </section>
      ))}
    </div>
  );
}

/** The Choix a block holds, to open them from its step. */
const choicesOf = (block: Block): BlockOf<'choice'>[] => (block.children ?? []).filter((c): c is BlockOf<'choice'> => c.type === 'choice');

export function EffectsEditor({ block, pack }: { block: Block; pack: Pack }) {
  if (block.type === 'choice') return <ChoiceEffects block={block} pack={pack} />;
  const checks = readChecks(block, pack.data);
  return (
    <div class="effects">
      {block.type === 'enemy' && <CombatEditor block={block} pack={pack} />}
      {block.type === 'enemy' && <h3 class="effects-title">Autres effets</h3>}
      <p class="muted small">
        Le texte reste libre : ces effets servent aux contrôles de cohérence, à la carte des étapes et à l'équilibrage. Symboles : + donne, −
        consomme, si requiert, ± donne puis peut retirer. La conséquence d'un test ou d'un combat de l'étape se déclare avec la condition
        « Si réussite », « Si échec », « Si victoire » ou « Si défaite ».
      </p>
      {choicesOf(block).map((c) => {
        const n = declaredEffects(c).length;
        return (
          <p class="notice-inline" key={c.id}>
            Ce que donne chaque option se déclare sur le Choix ({n ? `${n} effet${n > 1 ? 's' : ''}` : 'aucun effet pour l’instant'}).{' '}
            <button type="button" class="small" onClick={() => actions.selectBlock(c.id)}>
              Effets des options
            </button>
          </p>
        );
      })}
      <EffectList
        effects={block.effects ?? []}
        blockId={block.id}
        pack={pack}
        set={(next, field) => actions.setEffects(block.id, next, field)}
      />
      <TextLink holder={block} pack={pack} />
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
