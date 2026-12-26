/**
 * The fight of a Bloc ennemi, declared in its « Effets » tab: when it takes
 * place, the attack (2d6 + characteristic ≥ threshold, damage), the landmark
 * variant, the preparation, and what each row of the intention table does.
 * It is read in the printed text as the author types (see followCombat); a
 * value set here by hand is kept.
 */
import type { ComponentChildren } from 'preact';
import { combatFollowsText, enemyOf, optionsBefore, parseRange, proposeCombat } from '../../model/balance';
import { optionName } from '../../model/effects';
import { elementName, lifeOf, testable } from '../../model/player';
import type { BlockOf, EnemyCombat, FightLink, IntentEffect, Pack, ResultRow } from '../../model/types';
import { toPlain } from '../../model/richtext';
import * as actions from '../actions';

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

/** Whether one option of a Choix leads to the fight: no, yes, or on the outcome of its test. */
export function FightLinkSelect({ choice, index, enemy, label, pack }: { choice: BlockOf<'choice'>; index: number; enemy: string; label: string; pack: Pack }) {
  const option = choice.params.options[index];
  const link = option.fights?.find((f) => f.enemy === enemy);
  const key = (c: FightLink['condition']) => (c ? `${c.kind}|${c.stat}|${c.nd}` : 'yes');
  const tests = option.text.flatMap((t) => (t.type === 'test' ? [t] : []));
  const links: { link: FightLink; label: string }[] = [
    { link: { enemy }, label: 'mène au combat' },
    ...tests.flatMap(({ stat, nd }) => [
      { link: { enemy, condition: { kind: 'testFailure' as const, stat, nd } }, label: `mène au combat si échec : ${elementName(stat, pack.data)} ND ${nd}` },
      { link: { enemy, condition: { kind: 'testSuccess' as const, stat, nd } }, label: `mène au combat si réussite : ${elementName(stat, pack.data)} ND ${nd}` },
    ]),
  ];
  if (link && !links.some((l) => key(l.link.condition) === key(link.condition))) links.push({ link, label: "mène au combat (test absent de l'option)" });
  return (
    <label class="combat-link">
      {label}
      <select value={link ? key(link.condition) : ''} onChange={(e) => actions.setOptionFight(choice.id, index, enemy, links.find((l) => key(l.link.condition) === e.currentTarget.value)?.link)}>
        <option value="">n'y mène pas</option>
        {links.map((l) => (
          <option key={key(l.link.condition)} value={key(l.link.condition)}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** When the fight takes place: always, if the player does not avoid it, or through the options of the Choix before it. */
function CombatWhen({ block, pack }: { block: BlockOf<'enemy'>; pack: Pack }) {
  const options = optionsBefore(pack, block.id);
  const through = options.some((o) => o.choice.params.options[o.index].fights?.some((f) => f.enemy === block.id));
  return (
    <>
      <h4>Quand a-t-il lieu ?</h4>
      {options.map(({ choice, index }) => (
        <FightLinkSelect pack={pack} key={`${choice.id}:${index}`} choice={choice} index={index} enemy={block.id} label={`« ${optionName(choice, index)} »`} />
      ))}
      {through ? (
        <p class="muted small">Seulement si le joueur prend une option qui y mène.</p>
      ) : (
        <Row>
          <select aria-label="Quand le combat a lieu" value={block.params.avoidable ? 'maybe' : 'always'} onChange={(e) => actions.updateBlock(block.id, { avoidable: e.currentTarget.value === 'maybe' }, 'avoidable')}>
            <option value="always">Toujours</option>
            <option value="maybe">Le joueur peut l'éviter</option>
          </select>
        </Row>
      )}
    </>
  );
}

/** Under the parameters of the enemy: what the editor understood of the fight. */
export function CombatSummary({ block, pack, onOpen }: { block: BlockOf<'enemy'>; pack: Pack; onOpen: () => void }) {
  const { attack, undeclared } = enemyOf(block, pack.data);
  return (
    <p class="muted small">
      {attack
        ? `Combat compris : 2d6 + ${elementName(attack.stat, pack.data)} ≥ ${attack.threshold}, ${attack.damage} dégât${attack.damage > 1 ? 's' : ''}${undeclared.length ? ` ; à préciser : ${undeclared.join(', ')}` : ''}.`
        : `Combat pas encore compris : écris l'attaque comme « 2d6 + ${testable(pack.data)[0]?.name ?? 'Force'} ≥ 7 inflige 2 dégâts ».`}{' '}
      <button type="button" class="link" onClick={onOpen}>
        Voir le détail
      </button>
    </p>
  );
}

const NO_EFFECT: IntentEffect = { damage: 0, heal: 0, nextAttack: 0 };

export function CombatEditor({ block, pack }: { block: BlockOf<'enemy'>; pack: Pack }) {
  const p = block.params;
  const combat = p.combat ?? null;
  const landmarks = pack.data.landmarks;
  const stats = testable(pack.data);
  const lives = pack.data.player.filter((e) => e.kind !== 'check');
  const life = lifeOf(pack.data);
  const setCombat = (next: EnemyCombat | null, field: string) => actions.updateBlock(block.id, { combat: next }, `combat.${field}`);
  const patch = (c: Partial<EnemyCombat>, field: string) => combat && setCombat({ ...combat, ...c }, field);
  const setRow = (i: number, row: ResultRow, field: string) => actions.updateBlock(block.id, { intents: p.intents.map((r, j) => (j === i ? row : r)) }, `intents.${i}.${field}`);

  const fill = () => {
    const proposal = proposeCombat(block, pack.data);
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
        Lu dans le texte du bloc pendant que tu l'écris, pour les contrôles et l'équilibrage. Une valeur changée ici à la main est gardée.
      </p>
      {!p.enemy && !combatFollowsText(block, pack.data) && (
        <p class="notice-inline">
          Certaines valeurs ne sont pas celles du texte.{' '}
          <button type="button" class="small" onClick={fill} title="Lit l'attaque, la préparation et les intentions dans le texte du bloc">
            Reprendre celles du texte
          </button>
        </p>
      )}
      <CombatWhen block={block} pack={pack} />
      {!combat ? (
        <p>
          <button type="button" class="small" disabled={!stats.length} onClick={() => setCombat({ stat: stats[0].id, threshold: 7, damage: 2, variant: null, preparation: null }, 'add')}>
            Déclarer le combat
          </button>
        </p>
      ) : (
        <>
          <h4>Ton attaque</h4>
          <Row>
            2d6 +
            <select aria-label="Élément du joueur" value={combat.stat} onChange={(e) => patch({ stat: e.currentTarget.value }, 'stat')}>
              {!stats.some((e) => e.id === combat.stat) && <option value={combat.stat}>{elementName(combat.stat, pack.data)}</option>}
              {stats.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <Num label="≥" value={combat.threshold} min={2} max={20} onChange={(threshold) => patch({ threshold }, 'threshold')} />
            <Num label="dégâts" value={combat.damage} min={0} max={20} onChange={(damage) => patch({ damage }, 'damage')} />
          </Row>

          <h4>Ses coups</h4>
          <Row>
            font perdre
            <select
              aria-label="Ce que les coups de l'ennemi font perdre"
              value={combat.life ?? ''}
              onChange={(e) => {
                const { life: _l, ...rest } = combat;
                setCombat(e.currentTarget.value ? { ...rest, life: e.currentTarget.value } : rest, 'life');
              }}
            >
              <option value="">{life ? `${life.name} (défaite à 0)` : "rien : aucune jauge n'a « Défaite à 0 »"}</option>
              {lives
                .filter((e) => e !== life || combat.life === e.id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </select>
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
