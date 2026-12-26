/**
 * Équilibrage: chances of the tests, simulated fights and the range of each
 * resource day after day, computed from the pack (model/balance.ts).
 */
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import {
  listApproximations,
  listEnemies,
  listTests,
  resourceCurve,
  simulateCombat,
  testChance,
  type CombatSettings,
  type EnemyReading,
  type EnemyUse,
} from '../../model/balance';
import { EFFECT_VERB_SYMBOLS, effectTargetName } from '../../model/data';
import { elementName, findElement, isOpenAim, lifeOf, possibleBonuses, startValue, testable } from '../../model/player';
import { simulateCampaign, simulateHub, type Simulation } from '../../model/simulation';
import type { Effect, Pack } from '../../model/types';
import * as actions from '../actions';
import { useStore } from '../store';

/** Values of a simulation: the median, and the range of 8 plays in 10 when it differs. */
function SimTable({ sim }: { sim: Simulation }) {
  return (
    <div class="bal-scroll">
      <table class="bal-table bal-curve">
        <thead>
          <tr>
            <th />
            {sim.checkpoints.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sim.series.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.name}</th>
              {r.points.map((x, i) => (
                <td key={i} title={`Médiane ${x.mid} ; 8 parties sur 10 entre ${x.low} et ${x.high}`}>
                  <b>{x.mid}</b>
                  {x.low !== x.high && <small class="bal-range"> ({x.low}–{x.high})</small>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The hub and its expeditions, as the campaign holds them now. */
function useCampaignPacks(pack: Pack): { hub: Pack; expeditions: Pack[] } | undefined {
  const campaign = useStore((s) => s.campaign);
  return useMemo(() => {
    if (!campaign) return undefined;
    const packs = campaign.entries.map((e, i) => (i === campaign.current ? pack : e.history.present));
    const hubId = pack.type === 'hub' ? pack.id : pack.links.hub?.pack;
    const hub = packs.find((p) => p.id === hubId && p.type === 'hub');
    if (!hub) return undefined;
    const expeditions = hub.data.expeditions.map((x) => packs.find((p) => p.id === x.pack)).filter((p): p is Pack => !!p);
    return expeditions.length ? { hub, expeditions } : undefined;
  }, [campaign, pack]);
}

/** Bonuses shown for an element: those it can give, one per column (six at most). */
function bonusesOf(pack: Pack, id?: string): number[] {
  const element = id ? findElement(pack.data, id) : undefined;
  return element ? possibleBonuses(element).slice(0, 6) : [1, 2, 3];
}

/** « −1 PV, + Ami d'Aubin »: declared consequences, short. */
function effectsText(pack: Pack, effects: Effect[]): string {
  return (
    effects
      .map((e) => {
        const name = effectTargetName(pack, e.target) ?? '?';
        const q = e.quantity.trim().replace(/^[+−-]/, '');
        return `${e.approximate ? '≈ ' : ''}${EFFECT_VERB_SYMBOLS[e.verb]}${q ? `${q} ` : ' '}${name}`;
      })
      .join(', ') || '—'
  );
}
/** Mark of an approximate declaration, with the reminder on hover. */
function Approx({ what }: { what: string }) {
  return (
    <span class="bal-approx" title={`${what} : déclaration approximative, le chiffre ne dit pas tout.`}>
      ≈
    </span>
  );
}

const pct = (x: number) => `${Math.round(x * 100)} %`;
const one = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Class of a chance: easy, fair, hard, very hard. */
function level(x: number): string {
  return x >= 0.75 ? 'easy' : x >= 0.5 ? 'fair' : x >= 0.25 ? 'hard' : 'harsh';
}

function Chance({ value, children }: { value: number; children?: ComponentChildren }) {
  return (
    <td class={`bal-chance bal-chance--${level(value)}`}>
      <strong>{pct(value)}</strong>
      {children}
    </td>
  );
}

interface Settings {
  pv: number;
  rollModifier: number;
  damageBonus: number;
}

function NumberInput({ label, value, onChange, min, max, title }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; title?: string }) {
  return (
    <label class="bal-setting" title={title}>
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onInput={(e) => {
          const v = e.currentTarget.valueAsNumber;
          if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, Math.round(v))));
        }}
      />
    </label>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** What was read in the text of the Bloc ennemi, so the author sees what the figures rest on. */
function Reading({ enemy, pack }: { enemy: EnemyReading; pack: Pack }) {
  const life = enemy.life ? elementName(enemy.life, pack.data) : 'PV';
  const a = enemy.attack;
  const intents = enemy.intents.map((i) => {
    const range = i.from === i.to ? `${i.from}` : `${i.from}–${i.to}`;
    const parts = [i.damage && `−${i.damage} ${life}`, i.heal && `il regagne ${i.heal} PV`, i.nextAttack && `prochaine attaque ${signed(i.nextAttack)}`].filter(Boolean);
    return `${range} : ${parts.join(', ') || 'rien'}`;
  });
  return (
    <ul class="bal-reading">
      <li>
        {enemy.hp} PV{a ? ` · attaque 2d6 + ${elementName(a.stat, pack.data)} ≥ ${a.threshold}, ${a.damage} dégât${a.damage > 1 ? 's' : ''}` : ''}
      </li>
      {enemy.variant && (
        <li>
          Avec {enemy.variant.label} :{enemy.variant.threshold ? ` ≥ ${enemy.variant.threshold}` : ''}
          {enemy.variant.bonusDamage ? ` et +${enemy.variant.bonusDamage} dégât` : ''}
        </li>
      )}
      {enemy.preparation && <li>Préparation : {enemy.preparation.boxes} cases cochées d'office</li>}
      <li>
        Intention 1d{enemy.dieFaces} · {intents.join(' · ')}
      </li>
      {enemy.rage && (
        <li>
          {enemy.rage.label} : à {enemy.rage.hpAtMost} PV ou moins, +{enemy.rage.bonusDamage} dégât à ses attaques
        </li>
      )}
      {enemy.undeclared.length > 0 && (
        <li class="bal-unread">Sans effet déclaré, comptée comme « rien » : {enemy.undeclared.join(', ')}</li>
      )}
    </ul>
  );
}

function EnemyCard({ use, settings: given, pack }: { use: EnemyUse; settings: Settings; pack: Pack }) {
  const { enemy } = use;
  // The setting is about the usual life; another element (a troop) starts from its own value.
  const life = enemy.life ? findElement(pack.data, enemy.life) : undefined;
  const settings = life && life !== lifeOf(pack.data) ? { ...given, pv: startValue(life) } : given;
  const bonuses = bonusesOf(pack, enemy.attack?.stat);
  const lifeName = life?.name ?? 'PV';
  const configs: { label: string; variant: boolean; preparation: boolean }[] = [{ label: 'Sans condition', variant: false, preparation: false }];
  if (enemy.variant) configs.push({ label: `Avec ${enemy.variant.label}`, variant: true, preparation: false });
  if (enemy.preparation) configs.push({ label: `Préparation (${enemy.preparation.boxes} cases d'office)`, variant: false, preparation: true });
  if (enemy.variant && enemy.preparation) configs.push({ label: 'Les deux', variant: true, preparation: true });
  const results = useMemo(
    () =>
      configs.map((c) =>
        bonuses.map((stat) => simulateCombat(enemy, { ...settings, stat, variant: c.variant, preparation: c.preparation } satisfies CombatSettings)),
      ),
    [enemy, settings.pv, settings.rollModifier, settings.damageBonus, bonuses.join()],
  );
  const stat = enemy.attack ? elementName(enemy.attack.stat, pack.data) : '';
  return (
    <article class="bal-enemy">
      <h4>
        {enemy.name}{' '}
        {use.stepId ? (
          <button type="button" class="link" onClick={() => actions.selectBlock(use.stepId)}>
            {use.where}
          </button>
        ) : (
          <small>{use.where}</small>
        )}
      </h4>
      {enemy.approximate && (
        <p class="bal-approx-note">
          ≈ Combat déclaré approximatif : la déclaration ne décrit pas toutes ses règles. Les chances ci-dessous ne disent pas tout.
        </p>
      )}
      <Reading enemy={enemy} pack={pack} />
      {enemy.attack ? (
        <table class="bal-table">
          <thead>
            <tr>
              <th />
              {bonuses.map((s) => (
                <th key={s}>
                  {stat} {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {configs.map((c, ci) => (
              <tr key={c.label}>
                <th scope="row">{c.label}</th>
                {results[ci].map((r, si) =>
                  r ? (
                    <Chance key={si} value={r.win}>
                      <small>
                        {one(r.rounds)} tours
                        {r.win > 0 ? ` · −${one(r.pvLost)} ${lifeName}, −${r.pvLostBad} au pire` : ''}
                      </small>
                    </Chance>
                  ) : (
                    <td key={si}>—</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p class="bal-unread">
          Combat non déclaré : ouvre le bloc ennemi, onglet « Effets », et déclare l'attaque et les intentions (ou « Remplir d'après le
          texte »).{' '}
          <button type="button" class="link" onClick={() => actions.selectBlock(enemy.id)}>
            Ouvrir le bloc
          </button>
        </p>
      )}
    </article>
  );
}

export function BalancePage() {
  const pack = useStore((s) => s.history.present);
  const life = lifeOf(pack.data);
  const startPv = life ? startValue(life) : 10;
  const [settings, setSettings] = useState<Settings>({ pv: startPv, rollModifier: 0, damageBonus: 0 });
  const tests = useMemo(() => listTests(pack), [pack]);
  // One column per bonus that the elements of the sheet can give.
  const elements = testable(pack.data);
  const bonuses = [...new Set(elements.flatMap((e) => possibleBonuses(e)))].sort((a, b) => a - b).slice(0, 6);
  const enemies = useMemo(() => listEnemies(pack), [pack]);
  const curve = useMemo(() => resourceCurve(pack), [pack]);
  const hubSim = useMemo(() => (pack.type === 'hub' ? simulateHub(pack) : undefined), [pack]);
  const campaignPacks = useCampaignPacks(pack);
  const campaignRuns = useMemo(() => (campaignPacks ? simulateCampaign(campaignPacks.hub, campaignPacks.expeditions) : undefined), [campaignPacks]);
  const approximations = useMemo(() => listApproximations(pack), [pack]);
  const set = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <div class="page">
      <section class="balance" aria-label="Équilibrage">
        <h2>Équilibrage</h2>
        <p class="lede">
          Ce que les dés font du pack, calculé à partir de ce qui est déclaré : les balises de test et leurs conséquences, les combats des
          blocs ennemis et les effets des étapes. Règles du jeu : 2d6 + bonus de l'élément testé, réussi si le total atteint le seuil. Clique une étape
          pour l'ouvrir.
        </p>
        <div class="bal-settings">
          <NumberInput label={`${life?.name ?? 'PV'} au début du combat`} value={settings.pv} min={1} max={99} onChange={(pv) => set({ pv })} />
          <NumberInput
            label="Modificateur des jets"
            value={settings.rollModifier}
            min={-6}
            max={6}
            title="Par exemple −2 dans l'Obscur sans charge de torche"
            onChange={(rollModifier) => set({ rollModifier })}
          />
          <NumberInput
            label="Bonus aux dégâts"
            value={settings.damageBonus}
            min={0}
            max={5}
            title="Par exemple +1 avec un trait qui augmente les dégâts"
            onChange={(damageBonus) => set({ damageBonus })}
          />
        </div>

        {approximations.length > 0 && (
          <div class="bal-approx-list" role="note">
            <strong>
              ≈ {approximations.length} déclaration{approximations.length > 1 ? 's' : ''} marquée{approximations.length > 1 ? 's' : ''} approximative
              {approximations.length > 1 ? 's' : ''}
            </strong>{' '}
            : les chiffres qui en dépendent (signalés par ≈) ne disent pas tout.
            <ul>
              {approximations.map((a, i) => (
                <li key={i}>
                  <button type="button" class="link" onClick={() => actions.selectBlock(a.blockId)}>
                    {a.where}
                  </button>{' '}
                  · {a.what}
                </li>
              ))}
            </ul>
          </div>
        )}

        <h3>Tests</h3>
        {tests.length ? (
          <table class="bal-table bal-tests">
            <thead>
              <tr>
                <th>Où</th>
                <th>Test</th>
                {bonuses.map((s) => (
                  <th key={s}>Bonus {s}</th>
                ))}
                <th>Si réussite</th>
                <th>Si échec</th>
              </tr>
            </thead>
            <tbody>
              {tests.map((t, i) => (
                <tr key={i}>
                  <th scope="row">
                    <small>{t.group} · </small>
                    {t.stepId ? (
                      <button type="button" class="link" onClick={() => actions.selectBlock(t.stepId)}>
                        {t.where}
                      </button>
                    ) : (
                      t.where
                    )}
                  </th>
                  <td class="bal-test">
                    {elementName(t.stat, pack.data)} ND {t.nd}
                    {isOpenAim(pack.data, t.stat) && (
                      <span class="bal-approx" title="Le joueur peut envoyer un autre exemplaire : les bonus partent du meilleur.">
                        {' '}
                        ≈
                      </span>
                    )}
                  </td>
                  {bonuses.map((s) => (
                    <Chance key={s} value={testChance(s, t.nd, settings.rollModifier)} />
                  ))}
                  {!t.success ? (
                    <td colSpan={2} class="bal-fx">
                      <small>dans un encart : pas d'effets</small>
                    </td>
                  ) : !t.success.length && !t.failure?.length ? (
                    <td colSpan={2} class="bal-fx bal-unread">
                      non déclarées
                    </td>
                  ) : (
                    <>
                      <td class={`bal-fx${t.success.some((e) => e.approximate) ? ' bal-fx--approx' : ''}`}>{effectsText(pack, t.success)}</td>
                      <td class={`bal-fx${t.failure?.some((e) => e.approximate) ? ' bal-fx--approx' : ''}`}>{effectsText(pack, t.failure ?? [])}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p class="map-note">Aucune balise de test dans le pack.</p>
        )}

        <h3>Combats</h3>
        <p class="map-note">
          Chaque combat est joué 4 000 fois : ton attaque, puis l'intention de l'ennemi s'il tient encore debout. Chaque case donne la part des
          combats gagnés, leur durée moyenne, les PV perdus en moyenne et dans le pire dixième des victoires. Les pistes annexes (comme une
          berceuse) et les actions hors attaque ne sont pas simulées.
        </p>
        {enemies.length ? enemies.map((use, i) => <EnemyCard pack={pack} key={i} use={use} settings={settings} />) : <p class="map-note">Aucun bloc ennemi dans le pack.</p>}

        {hubSim && (
          <>
            <h3>Le séjour au hub, joué 1 000 fois</h3>
            <p class="map-note">
              Un hub ne se lit pas dans l’ordre : chaque jour, l’événement du jour, puis des visites tirées au hasard parmi les lieux ouverts (une
              le jour 1, deux les autres jours), recto à la première visite, verso ensuite, puis la nuit. Un effet « possible » arrive une fois
              sur deux ; un effet sur un test, avec la chance du test. En gras la médiane, entre parenthèses 8 parties sur 10.
            </p>
            <SimTable sim={hubSim} />
          </>
        )}
        {campaignPacks && campaignRuns && (
          <>
            <h3>La campagne, jouée 1 000 fois dans chaque ordre</h3>
            <p class="map-note">
              « {campaignPacks.hub.shortTitle.trim() || campaignPacks.hub.title} », puis ses expéditions et leurs retours, dans chaque ordre. Une
              expédition est la même quel que soit l’ordre : compare les deux pour voir si la seconde devient trop facile. Chaque rencontre est jouée comme un combat, avec les PV du
              moment : c’est le pire cas. Une défaite remet à la moitié des PV max.
            </p>
            {campaignRuns.map((run) => (
              <div key={run.order.join()} class="bal-campaign">
                <h4>{run.order.join(' puis ')}</h4>
                <SimTable sim={run.simulation} />
              </div>
            ))}
          </>
        )}

        <h3>{pack.type === 'hub' ? 'Ressources par rôle de feuille, dans l’ordre des feuilles' : 'Ressources jour après jour'}</h3>
        <p class="map-note">
          Valeur la plus basse et la plus haute possibles à la fin de chaque journée, nuit comprise. Lues dans les effets des étapes (un effet
          sans quantité compte pour 1 ; un effet « possible » ou soumis à une réussite, un échec, une victoire ou une défaite n'est compté que
          dans un sens) et dans les lignes de nuit (« +2 fatigue » sur une ligne obligatoire est certain). Chaque combat déclaré coûte de 0 PV
          aux PV perdus dans le pire dixième des combats (un combat perdu coûte tous les PV), en début de partie (caractéristique 1, sans
          variante ni préparation).
        </p>
        {curve.resources.length ? (
          <div class="bal-scroll">
            <table class="bal-table bal-curve">
              <thead>
                <tr>
                  <th />
                  <th>Départ</th>
                  {curve.groups.map((g) => (
                    <th key={g}>{g}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {curve.resources.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.name}</th>
                    <td>{r.start}</td>
                    {r.ranges.map((x, i) => (
                      <td key={i} class={x.low < 0 ? 'bal-negative' : undefined} title={x.low < 0 ? 'Peut passer sous zéro' : undefined}>
                        {x.low === x.high ? x.low : `${x.low} à ${x.high}`}
                        {x.approximate && <Approx what={`${r.name}, ${curve.groups[i]}`} />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p class="map-note">Aucun effet sur une ressource : déclare-les dans l'onglet « Effets » des étapes.</p>
        )}
      </section>
    </div>
  );
}
