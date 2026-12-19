/**
 * The fight of a Bloc ennemi, declared in its « Effets » tab: the attack
 * (2d6 + characteristic ≥ threshold, damage), the landmark variant, the
 * preparation, and what each row of the intention table does. The printed
 * text stays free; « Remplir d'après le texte » proposes a declaration.
 */
import type { ComponentChildren } from 'preact';
import { parseRange, proposeCombat } from '../../model/balance';
import type { BlockOf, EnemyCombat, IntentEffect, Pack, ResultRow } from '../../model/types';
import { toPlain } from '../../model/richtext';
import * as actions from '../actions';
import { STATS } from '../suggestions';

function Num({ label, value, onChange, min = 0, max = 99 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <label class="combat-num">
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onInput={(e) => {
          const v = e.currentTarget.valueAsNumber;
          if (Number.isFinite(v)) onChange(Math.round(v));
        }}
      />
    </label>
  );
}

function Row({ children }: { children: ComponentChildren }) {
  return <div class="combat-row">{children}</div>;
}

const NO_EFFECT: IntentEffect = { damage: 0, heal: 0, nextAttack: 0 };

export function CombatEditor({ block, pack }: { block: BlockOf<'enemy'>; pack: Pack }) {
  const p = block.params;
  const combat = p.combat ?? null;
  const landmarks = pack.data.landmarks;
  const setCombat = (next: EnemyCombat | null, field: string) => actions.updateBlock(block.id, { combat: next }, `combat.${field}`);
  const patch = (c: Partial<EnemyCombat>, field: string) => combat && setCombat({ ...combat, ...c }, field);
  const setRow = (i: number, row: ResultRow, field: string) => actions.updateBlock(block.id, { intents: p.intents.map((r, j) => (j === i ? row : r)) }, `intents.${i}.${field}`);

  const fill = () => {
    const proposal = proposeCombat(block);
    actions.updateBlock(block.id, { combat: proposal.combat ?? combat, intents: proposal.intents }, 'combat.fill');
    actions.notify(
      proposal.unread.length
        ? `Rempli d'après le texte, sauf : ${proposal.unread.join(' ; ')}. Vérifie et complète.`
        : "Rempli d'après le texte : vérifie chaque valeur.",
      proposal.unread.length ? 'error' : 'info',
    );
  };

  return (
    <section class="combat" aria-label="Combat déclaré">
      <h3>Combat</h3>
      <p class="muted small">
        Ce que fait le combat, déclaré à part du texte imprimé : il sert aux contrôles et à l'équilibrage (simulation du combat, PV perdus
        jour après jour).
      </p>
      <button type="button" class="small" onClick={fill} title="Lit l'attaque, la préparation et les intentions dans le texte du bloc">
        Remplir d'après le texte
      </button>
      {!combat ? (
        <p>
          <button type="button" class="small" onClick={() => setCombat({ stat: STATS[0], threshold: 7, damage: 2, variant: null, preparation: null }, 'add')}>
            Déclarer le combat
          </button>
        </p>
      ) : (
        <>
          <h4>Ton attaque</h4>
          <Row>
            2d6 +
            <select aria-label="Caractéristique" value={combat.stat} onChange={(e) => patch({ stat: e.currentTarget.value }, 'stat')}>
              {[...new Set([...STATS, combat.stat])].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <Num label="≥" value={combat.threshold} min={2} max={20} onChange={(threshold) => patch({ threshold }, 'threshold')} />
            <Num label="dégâts" value={combat.damage} min={0} max={20} onChange={(damage) => patch({ damage }, 'damage')} />
          </Row>

          <h4>Variante</h4>
          <Row>
            Avec
            <select
              aria-label="Repère de la variante"
              value={combat.variant?.landmark ?? ''}
              onChange={(e) => {
                const landmark = e.currentTarget.value;
                patch({ variant: landmark ? { threshold: null, bonusDamage: 0, ...combat.variant, landmark } : null }, 'variant');
              }}
            >
              <option value="">aucune variante</option>
              {landmarks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            {combat.variant && (
              <>
                <Num
                  label="seuil ≥"
                  value={combat.variant.threshold ?? combat.threshold}
                  min={2}
                  max={20}
                  onChange={(threshold) => patch({ variant: { ...combat.variant!, threshold: threshold === combat.threshold ? null : threshold } }, 'variant.threshold')}
                />
                <Num label="dégâts +" value={combat.variant.bonusDamage} max={20} onChange={(bonusDamage) => patch({ variant: { ...combat.variant!, bonusDamage } }, 'variant.bonus')} />
              </>
            )}
          </Row>

          <h4>Préparation</h4>
          <Row>
            <select
              aria-label="Repère de la préparation"
              value={combat.preparation?.landmark ?? ''}
              onChange={(e) => {
                const landmark = e.currentTarget.value;
                patch({ preparation: landmark ? { ifMissing: true, boxes: 1, ...combat.preparation, landmark } : null }, 'preparation');
              }}
            >
              <option value="">aucune préparation</option>
              {landmarks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            {combat.preparation && (
              <>
                <select
                  aria-label="Condition"
                  value={combat.preparation.ifMissing ? 'missing' : 'has'}
                  onChange={(e) => patch({ preparation: { ...combat.preparation!, ifMissing: e.currentTarget.value === 'missing' } }, 'preparation.if')}
                >
                  <option value="missing">si tu ne l'as pas</option>
                  <option value="has">si tu l'as</option>
                </select>
                <Num label="cases d'office" value={combat.preparation.boxes} min={1} max={60} onChange={(boxes) => patch({ preparation: { ...combat.preparation!, boxes } }, 'preparation.boxes')} />
              </>
            )}
          </Row>
          <label class="effect-approx" title="La déclaration ne représente pas complètement le combat (une piste annexe, une règle qu'elle ne sait pas décrire) : l'équilibrage le rappellera">
            <input
              type="checkbox"
              checked={!!combat.approximate}
              onChange={(e) => {
                const { approximate: _a, ...rest } = combat;
                setCombat(e.currentTarget.checked ? { ...rest, approximate: true } : rest, 'approx');
              }}
            />{' '}
            Approximatif : le combat a des règles que cette déclaration ne décrit pas
          </label>
          <button type="button" class="small danger" onClick={() => setCombat(null, 'remove')}>
            Retirer la déclaration
          </button>
        </>
      )}

      <h4>Table d'intention</h4>
      {p.intents.length === 0 && <p class="muted small">Ajoute des lignes dans l'onglet « Paramètres ».</p>}
      {p.intents.map((row, i) => {
        const named = !parseRange(row.range);
        const text = toPlain(row.text);
        return (
          <div class="combat-intent" key={i}>
            <div class="combat-intent-text">
              <strong>{row.range || '?'}</strong> {text.length > 70 ? `${text.slice(0, 69)}…` : text}
            </div>
            {named ? (
              row.state ? (
                <Row>
                  à
                  <Num label="" value={row.state.hpAtMost} min={0} max={60} onChange={(hpAtMost) => setRow(i, { ...row, state: { ...row.state!, hpAtMost } }, 'hp')} />
                  PV ou moins, dégâts +
                  <Num label="" value={row.state.bonusDamage} max={20} onChange={(bonusDamage) => setRow(i, { ...row, state: { ...row.state!, bonusDamage } }, 'bonus')} />
                  <button type="button" class="icon" title="Retirer" onClick={() => setRow(i, { range: row.range, text: row.text }, 'state')}>
                    ×
                  </button>
                </Row>
              ) : (
                <button type="button" class="small" onClick={() => setRow(i, { ...row, state: { hpAtMost: Math.floor(p.hp / 2), bonusDamage: 1 } }, 'state')}>
                  Déclarer cet état
                </button>
              )
            ) : (
              <Row>
                <Num label="tu perds (PV)" value={(row.effect ?? NO_EFFECT).damage} max={60} onChange={(damage) => setRow(i, { ...row, effect: { ...(row.effect ?? NO_EFFECT), damage } }, 'damage')} />
                <Num label="il regagne (PV)" value={(row.effect ?? NO_EFFECT).heal} max={60} onChange={(heal) => setRow(i, { ...row, effect: { ...(row.effect ?? NO_EFFECT), heal } }, 'heal')} />
                <Num
                  label="ta prochaine attaque"
                  value={(row.effect ?? NO_EFFECT).nextAttack}
                  min={-10}
                  max={10}
                  onChange={(nextAttack) => setRow(i, { ...row, effect: { ...(row.effect ?? NO_EFFECT), nextAttack } }, 'next')}
                />
                {!row.effect && (
                  <>
                    <span class="combat-undeclared">non déclaré</span>
                    <button type="button" class="small" onClick={() => setRow(i, { ...row, effect: NO_EFFECT }, 'none')}>
                      Sans effet
                    </button>
                  </>
                )}
              </Row>
            )}
          </div>
        );
      })}
    </section>
  );
}
