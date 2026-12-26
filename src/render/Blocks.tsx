/**
 * Rendering of every component of the catalogue. The markup depends only on
 * the parameters; the look comes from components.css. This rendering is
 * shared by the editor preview, printing and (later) the test mode and the
 * web export.
 */
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { findCrossResource, parseCrossKey } from '../model/campaign';
import { enemyCard, enemyCount } from '../model/enemies';
import { NIGHT_STATUS_LABELS } from '../model/catalog';
import { findResource, refName, refReminder } from '../model/data';
import { aimAt, copyName, copyNameKey, findElement, maxValue, plainName, playedName, startValue, tickedBoxes } from '../model/player';
import { isEmpty, resolveInline, showRefs } from '../model/richtext';
import { echoKey, faceTarget, lockDayLabel, lockNoticeText, packTarget, parseTarget } from '../model/hub';
import { sheetLocation, stepPrefix } from '../model/pack';
import type { Block, BlockOf, NightRow, NumberedItem, PackData, PlayerElement, Words } from '../model/types';
import { dayCount, dayWord, toPlace, wordsOf } from '../model/universe';
import { useFace, useRender, type PlayState } from './context';
import { Editable } from './Editable';
import { RichText } from './RichText';
import { sanitizeSvg } from './svg';

/** Plain text with its renvois (« {§:id} », « {jour:id} ») shown as numbers. */
function useRefs(value: string): string {
  return showRefs(value, useRender().numbers);
}

type Props<T extends Block['type']> = { block: BlockOf<T> };

/** Attributes every block root carries: its id, and the selection marker. */
function useBlockAttrs(block: Block) {
  const { selectedId } = useRender();
  return {
    'data-block-id': block.id,
    'data-selected': selectedId === block.id ? '' : undefined,
  };
}

/**
 * A box the player ticks: a plain mark on paper, a checkbox in test mode.
 * `k` is the key of its state: boxes linked to the same data share it.
 */
function Tick({ k, cls, play: own, ticked = false }: { k: string; cls: string; play?: PlayState; /** Ticked at the start (character sheet). */ ticked?: boolean }) {
  const shared = useRender().play;
  const play = own ?? shared;
  if (!play) return <i class={ticked ? `${cls} is-ticked` : cls} />;
  const on = (play.get(k) ?? ticked) === true;
  const toggle = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    play.set(k, !on);
  };
  return (
    <i
      class={cls}
      role="checkbox"
      aria-checked={on}
      tabIndex={0}
      onClick={toggle}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && toggle(e)}
    />
  );
}

/** A number the player changes with − and + (counters: resources, characteristics). */
function useCount(k: string, start: number): number {
  const { play } = useRender();
  const v = play?.get(k);
  return typeof v === 'number' ? v : start;
}

/** Free text the player writes in test mode; the greyed example otherwise. */
function PlayText({
  k,
  cls,
  placeholder,
  style,
  bare,
  children,
}: {
  k: string;
  cls: string;
  placeholder: string;
  style?: Record<string, string>;
  /** On paper, the children alone (no wrapper). */
  bare?: boolean;
  children: ComponentChildren;
}) {
  const { play } = useRender();
  if (!play) {
    if (bare) return <>{children}</>;
    return (
      <span class={cls} style={style}>
        {children}
      </span>
    );
  }
  const value = play.get(k);
  return (
    <textarea
      class={`${cls} play-text`}
      style={style}
      placeholder={placeholder}
      value={typeof value === 'string' ? value : ''}
      onInput={(e) => play.set(k, e.currentTarget.value)}
      aria-label={placeholder || 'Notes'}
    />
  );
}

function Children({ blocks }: { blocks?: Block[] }) {
  return <>{blocks?.map((b) => <BlockView key={b.id} block={b} />)}</>;
}

function DayHeader({ block }: Props<'dayHeader'>) {
  const { data, pack } = useRender();
  const { day, subtitle, environment, defeatSymbol } = block.params;
  const env = environment && data.environments.some((e) => e.id === environment) ? environment : '';
  // On a return sheet: « Retour à Salicorne · 2 jours », the number being the days spent in town.
  const back = useFace().sheet?.role === 'return';
  const words = wordsOf(data);
  return (
    <p class="day-header" {...useBlockAttrs(block)}>
      {back ? `Retour ${pack.hubName ? `à ${pack.hubName}` : toPlace(words.town)} · ${dayCount(words, day)}` : `${words.day} ${day}`}
      {subtitle ? ' · ' : ''}
      {subtitle && (
        <Editable block={block} path="subtitle">
          {subtitle}
        </Editable>
      )}
      {env ? (subtitle ? ' ' : ' · ') : ''}
      {env && <span class="env-badge">{resolveInline({ type: 'env', ref: env }, { data, numbers: new Map() }).text}</span>}
      {defeatSymbol.trim() && (
        <>
          {' '}
          <span class="defeat-badge">{words.defeat} {defeatSymbol}</span>
        </>
      )}
    </p>
  );
}

function PageTitle({ block }: Props<'pageTitle'>) {
  return (
    <h2 {...useBlockAttrs(block)}>
      <Editable block={block} path="text">
        {block.params.text}
      </Editable>
    </h2>
  );
}

function Lede({ block }: Props<'lede'>) {
  return (
    <p class="lede" {...useBlockAttrs(block)}>
      <Editable block={block} path="text" rich>
        <RichText value={block.params.text} />
      </Editable>
    </p>
  );
}

function Step({ block }: Props<'step'>) {
  const { numbers } = useRender();
  // The steps of a return or replacement sheet are numbered apart: R1, R2…, N1, N2…
  const prefix = stepPrefix(useFace().sheet);
  return (
    <div class="step" {...useBlockAttrs(block)}>
      <b class="step-number">
        {prefix}
        {numbers.get(block.id) ?? '?'}
      </b>
      <h3 class="step-title">
        <Editable block={block} path="title">
          {block.params.title}
        </Editable>
      </h3>
      <Children blocks={block.children} />
    </div>
  );
}

function Paragraph({ block }: Props<'paragraph'>) {
  return (
    <p {...useBlockAttrs(block)}>
      <Editable block={block} path="text" rich>
        <RichText value={block.params.text} />
      </Editable>
    </p>
  );
}

function List({ block }: Props<'list'>) {
  return (
    <ul {...useBlockAttrs(block)}>
      {block.params.items.map((item, i) => (
        <li key={i}>
          <Editable block={block} path={`items.${i}.text`} rich>
            <RichText value={item.text} />
          </Editable>
          {item.sub.length > 0 && (
            <ul>
              {item.sub.map((sub, j) => (
                <li key={j}>
                  <Editable block={block} path={`items.${i}.sub.${j}`} rich>
                    <RichText value={sub} />
                  </Editable>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function Illustration({ block }: Props<'illustration'>) {
  const { resolveAsset } = useRender();
  const { image, alt } = block.params;
  const asset = image ? resolveAsset(image) : undefined;
  const svg = useMemo(() => (asset?.svg ? sanitizeSvg(asset.svg, alt) : null), [asset?.svg, alt]);
  const attrs = useBlockAttrs(block);
  if (svg) return <div class="illustration" {...attrs} dangerouslySetInnerHTML={{ __html: svg }} />;
  if (asset) {
    return (
      <div class="illustration" {...attrs}>
        <img src={asset.url} alt={alt} />
      </div>
    );
  }
  return (
    <div class="illustration illustration--missing" {...attrs}>
      {image ? `Image introuvable : ${image}` : 'Aucune image choisie'}
    </div>
  );
}

function TurnHint({ block }: Props<'turnHint'>) {
  return (
    <p class="turn-hint" {...useBlockAttrs(block)}>
      <Editable block={block} path="text" rich>
        <RichText value={block.params.text} />
      </Editable>
    </p>
  );
}

function FaceNote({ block }: Props<'faceNote'>) {
  return (
    <p class="face-note" {...useBlockAttrs(block)}>
      <Editable block={block} path="text">
        {useRefs(block.params.text)}
      </Editable>
    </p>
  );
}

function Choice({ block }: Props<'choice'>) {
  const { prompt, options, passOption } = block.params;
  return (
    <div class="choice" {...useBlockAttrs(block)}>
      {!isEmpty(prompt) && (
        <p>
          <Editable block={block} path="prompt" rich>
            <RichText value={prompt} />
          </Editable>
        </p>
      )}
      <ul>
        {options.map((o, i) => (
          <li key={i}>
            <Tick k={`choice:${block.id}:${i}`} cls="choice-box" />
            {o.label && (
              <>
                <b>
                  <Editable block={block} path={`options.${i}.label`}>
                    {o.label}
                  </Editable>
                </b>{' '}
                :{' '}
              </>
            )}
            <Editable block={block} path={`options.${i}.text`} rich>
              <RichText value={o.text} />
            </Editable>
          </li>
        ))}
        {!isEmpty(passOption) && (
          <li>
            <Tick k={`choice:${block.id}:pass`} cls="choice-box" />
            <Editable block={block} path="passOption" rich>
              <RichText value={passOption} />
            </Editable>
          </li>
        )}
      </ul>
    </div>
  );
}

function ResultTable({ block }: Props<'resultTable'>) {
  const { rows, reroll } = block.params;
  return (
    <div class="result-table" {...useBlockAttrs(block)}>
      <ul>
        {rows.map((r, i) => (
          <li key={i}>
            <b>{r.range} :</b>{' '}
            <Editable block={block} path={`rows.${i}.text`} rich>
              <RichText value={r.text} />
            </Editable>
          </li>
        ))}
      </ul>
      {!isEmpty(reroll) && (
        <p>
          <Editable block={block} path="reroll" rich>
            <RichText value={reroll} />
          </Editable>
        </p>
      )}
    </div>
  );
}

const SERVICE_LIMIT_LABELS: Record<string, (words: Words) => string> = { visit: () => 'par visite', day: (words) => `par ${dayWord(words)}`, stay: () => 'par séjour' };

/**
 * Boutique. Without effect, the two columns of Creuxval; with an « Effet »
 * column, or as services, a header row as in the market of Salicorne.
 */
function Shop({ block }: Props<'shop'>) {
  const { items, variant, priceNote } = block.params;
  const words = wordsOf(useRender().data);
  const services = variant === 'services';
  const withEffect = services || items.some((item) => item.effect?.trim());
  const withLimit = services && items.some((item) => item.limit);
  const note = useRefs(priceNote ?? '');
  const table = (attrs: Record<string, unknown>) => (
    <table class={`shop${withEffect ? ' shop--effects' : ''}`} {...attrs}>
      {withEffect && (
        <thead>
          <tr>
            <th>{services ? 'Service' : 'Article'}</th>
            <th>Prix</th>
            <th>Effet</th>
            {withLimit && <th>Limite</th>}
          </tr>
        </thead>
      )}
      <tbody>
        {items.map((item, i) => (
          <tr key={i}>
            <td>
              {item.name}
              {item.detail ? ` (${item.detail})` : ''}
            </td>
            <td>{item.price}</td>
            {withEffect && <td>{item.effect ?? ''}</td>}
            {withLimit && <td>{SERVICE_LIMIT_LABELS[item.limit ?? '']?.(words) ?? ''}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const attrs = useBlockAttrs(block);
  if (!note.trim()) return table(attrs);
  return (
    <div class="shop-block" {...attrs}>
      {table({})}
      <p class="face-note shop-note">
        <Editable block={block} path="priceNote">
          {note}
        </Editable>
      </p>
    </div>
  );
}

function Consequences({ block }: Props<'consequences'>) {
  return (
    <div class="consequences" {...useBlockAttrs(block)}>
      <h3>
        ↻{' '}
        <Editable block={block} path="title">
          {block.params.title}
        </Editable>
      </h3>
      <Children blocks={block.children} />
    </div>
  );
}

function EndBanner({ block }: Props<'endBanner'>) {
  return (
    <div class="end-banner" {...useBlockAttrs(block)}>
      <strong>
        ☾{' '}
        <Editable block={block} path="title">
          {useRefs(block.params.title)}
        </Editable>
      </strong>
      <span>
        <Editable block={block} path="instruction">
          {useRefs(block.params.instruction)}
        </Editable>
      </span>
    </div>
  );
}

function NightRowView({ row, k }: { row: NightRow; k: string }) {
  return (
    <div class="night-row">
      <Tick k={k} cls="night-box" />
      <span>
        {useRefs(row.action)} <small class={`night-status night-status--${row.status}`}>{NIGHT_STATUS_LABELS[row.status]}</small>
      </span>
      <em>{useRefs(row.effect)}</em>
    </div>
  );
}

/** Rows in order; consecutive « l'un ou l'autre » rows are grouped. */
function nightEntries(rows: NightRow[], key: string): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let group: NightRow[] = [];
  let first = 0;
  const flush = () => {
    if (group.length) {
      out.push(
        <div class="night-pair" key={`g${out.length}`}>
          {group.map((r, i) => (
            <NightRowView key={i} row={r} k={`${key}:${first + i}`} />
          ))}
        </div>,
      );
    }
    group = [];
  };
  rows.forEach((row, i) => {
    if (row.status === 'either') {
      if (!group.length) first = i;
      group.push(row);
    } else {
      flush();
      out.push(<NightRowView key={`r${i}`} row={row} k={`${key}:${i}`} />);
    }
  });
  flush();
  return out;
}

function NightList({ block }: Props<'nightList'>) {
  const { nightRows } = useRender();
  const { rows: own, questTitle, common: withCommon, groupTitle } = block.params;
  const rows = withCommon ? [...nightRows, ...own] : own;
  const common = rows.filter((r) => !r.quest && !r.group);
  const group = rows.filter((r) => r.group && !r.quest);
  const quest = rows.filter((r) => r.quest);
  return (
    <div class="night-list" {...useBlockAttrs(block)}>
      {nightEntries(common, `night:${block.id}`)}
      {group.length > 0 && groupTitle?.trim() && <div class="night-quest">{groupTitle.trim()}</div>}
      {nightEntries(group, `night:${block.id}:group`)}
      {quest.length > 0 && <div class="night-quest">Si {questTitle || 'quête'} :</div>}
      {nightEntries(quest, `night:${block.id}:quest`)}
    </div>
  );
}

function CardChoice({ block }: Props<'cardChoice'>) {
  return (
    <div class="card-choice" {...useBlockAttrs(block)}>
      {block.params.cards.map((c, i) => (
        <div key={i}>
          <Tick k={`choice:${block.id}:${i}`} cls="choice-box" />
          <strong>
            <Editable block={block} path={`cards.${i}.title`}>
              {c.title}
            </Editable>
          </strong>
          <span>
            <Editable block={block} path={`cards.${i}.text`} rich>
              <RichText value={c.text} />
            </Editable>
          </span>
        </div>
      ))}
    </div>
  );
}

function RulesBox({ block }: Props<'rulesBox'>) {
  return (
    <div class="rules-box" {...useBlockAttrs(block)}>
      {block.params.rules.map((r, i) => (
        <p key={i}>
          {!isEmpty(r.term) && (
            <>
              <b>
                <Editable block={block} path={`rules.${i}.term`} rich>
                  <RichText value={r.term} />
                </Editable>
              </b>
              {' : '}
            </>
          )}
          <Editable block={block} path={`rules.${i}.text`} rich>
            <RichText value={r.text} />
          </Editable>
        </p>
      ))}
    </div>
  );
}

/** Boxes and style of a Piste de cases: its own, those of the declared track, or a row of boxes of the character sheet. */
export function trackShape(params: BlockOf<'track'>['params'], data: PackData, days = 0) {
  const row = params.track ? findElement(data, params.track) : undefined;
  if (row?.kind === 'boxes') return { label: params.label.trim() || row.name, boxes: row.boxes, countdown: false, perDay: false, row };
  const linked = params.track ? data.tracks.find((t) => t.id === params.track) : undefined;
  const perDay = linked?.perDay === true;
  return {
    label: params.label.trim() || linked?.name || '',
    boxes: linked ? linked.boxes : perDay ? days : params.boxes,
    countdown: linked ? linked.countdown : params.countdown,
    perDay,
    row: undefined,
  };
}

/** Boxes of a track or of hit points. In test mode, a click fills the boxes up to it (again: one less). */
function Boxes({
  count,
  countdown,
  inline,
  k,
  numbered,
  row,
}: {
  count: number;
  countdown?: boolean;
  inline?: boolean;
  k: string;
  numbered?: boolean;
  /** Row of the character sheet: its value is kept, not its ticked boxes, and it starts with some ticked. */
  row?: PlayerElement;
}) {
  const { play } = useRender();
  const value = useCount(k, row ? startValue(row) : 0);
  const filled = row ? tickedBoxes(row, value) : value;
  const Tag = inline ? 'span' : 'div';
  const cls = ['track', countdown && 'track--countdown', numbered && 'track--numbered'].filter(Boolean).join(' ');
  return (
    <Tag class={cls}>
      {Array.from({ length: Math.max(0, Math.min(count, 60)) }, (_, i) =>
        play ? (
          <i
            key={i}
            class="track-box"
            role="checkbox"
            aria-checked={i < filled}
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              const ticked = filled === i + 1 ? i : i + 1;
              play.set(k, row ? tickedBoxes(row, ticked) : ticked);
            }}
          >
            {numbered && <span>{i + 1}</span>}
          </i>
        ) : (
          <i key={i} class={row && i < filled ? 'track-box is-ticked' : 'track-box'}>
            {numbered && <span>{i + 1}</span>}
          </i>
        ),
      )}
    </Tag>
  );
}

function Track({ block }: Props<'track'>) {
  const { data, pack } = useRender();
  const { label, boxes, countdown, perDay, row } = trackShape(block.params, data, pack.days);
  if (row)
    return (
      <div class="track-row" {...useBlockAttrs(block)}>
        <span>{label}</span>
        <Boxes count={boxes} k={`res:${row.id}`} row={row} />
      </div>
    );
  return (
    <div class="track-block" {...useBlockAttrs(block)}>
      {label && <div>{label}</div>}
      <Boxes count={boxes} countdown={countdown} numbered={perDay} k={`track:${block.params.track || block.id}`} />
    </div>
  );
}

/**
 * Side track inside a Bloc ennemi: « Berceuse : » then the boxes. Several
 * share one line (« Sceau : □□ · Salé relevé : □□□□ »): a called enemy
 * fights with its own PV.
 */
function SideTrack({ block, inline }: Props<'track'> & { inline?: boolean }) {
  const { data, pack } = useRender();
  const { label, boxes, countdown, row } = trackShape(block.params, data, pack.days);
  const Tag = inline ? 'span' : 'div';
  return (
    <Tag {...useBlockAttrs(block)}>
      {label} : <Boxes count={boxes} countdown={countdown} inline k={row ? `res:${row.id}` : `track:${block.params.track || block.id}`} row={row} />
    </Tag>
  );
}

function Enemy({ block }: Props<'enemy'>) {
  const { countCondition, groupNote, compact } = block.params;
  const { data, faces } = useRender();
  const card = enemyCard(block.params, data);
  const words = wordsOf(data);
  const { count, max } = enemyCount(block.params);
  const { name, hp, preparation, attack, intentDie, intentNote, intents } = card;
  // A text of the card is edited where it is written: in the block, or in the pack data for a renvoi.
  const own = !card.declared;
  const title = `${name}${max > count ? ` (${count}, ou ${max}${countCondition?.trim() ? ` avec ${countCondition.trim()}` : ''})` : ''}`;
  const hpRows = Array.from({ length: max }, (_, i) => <Boxes key={i} count={hp} k={i ? `hp:${block.id}:${i}` : `hp:${block.id}`} />);
  if (compact && card.declared) {
    const where = faces?.enemyCards.get(card.declared.id);
    return (
      <div class="enemy-reminder" {...useBlockAttrs(block)}>
        {name}
        {where && <span class="face-note"> (même carte qu'au {where})</span>} : <Boxes count={hp} inline k={`hp:${block.id}`} />
      </div>
    );
  }
  return (
    <div class="enemy" {...useBlockAttrs(block)}>
      <h3>{own && max <= count ? <Editable block={block} path="name">{name}</Editable> : title}</h3>
      <div>
        {words.enemyLife} {hpRows}
      </div>
      {groupNote?.trim() && <p class="face-note enemy-note">{groupNote.trim()}</p>}
      {preparation.map((line, i) => (
        <div key={i}>
          {own ? (
            <Editable block={block} path={`preparation.${i}`} rich>
              <RichText value={line} />
            </Editable>
          ) : (
            <RichText value={line} />
          )}
        </div>
      ))}
      <div>
        <b>{words.attack} :</b>{' '}
        {own ? (
          <Editable block={block} path="attack" rich>
            <RichText value={attack} />
          </Editable>
        ) : (
          <RichText value={attack} />
        )}
      </div>
      {(block.children?.length ?? 0) > 1 ? (
        <div class="enemy-side">
          {block.children!.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ' · '}
              {c.type === 'track' ? <SideTrack block={c} inline /> : <BlockView block={c} />}
            </span>
          ))}
        </div>
      ) : (
        block.children?.map((c) => (c.type === 'track' ? <SideTrack key={c.id} block={c} /> : <BlockView key={c.id} block={c} />))
      )}
      <table>
        <tbody>
          <tr>
            <td>{intentDie}</td>
            <td>
              <b>{words.intent}</b>
              {intentNote ? `, ${intentNote}` : ''}
            </td>
          </tr>
          {intents.map((r, i) => (
            <tr key={i}>
              <td>{r.range}</td>
              <td>
                {own ? (
                  <Editable block={block} path={`intents.${i}.text`} rich>
                    <RichText value={r.text} />
                  </Editable>
                ) : (
                  <RichText value={r.text} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Saut de colonne: nothing printed; the next block starts a column. */
function ColumnBreak({ block }: Props<'columnBreak'>) {
  return <div class="column-break" {...useBlockAttrs(block)} />;
}

function SectionTitle({ block }: Props<'sectionTitle'>) {
  return (
    <h3 class="section-title" {...useBlockAttrs(block)}>
      <Editable block={block} path="text">
        {block.params.text}
      </Editable>
    </h3>
  );
}

/** Value of a player element: that of the play on screen, or at the start. */
function inPlay(play: PlayState | undefined, data: PackData, id: string): number | undefined {
  const v = play?.get(`res:${id}`);
  return typeof v === 'number' ? v : findResource(data, id)?.start;
}

function Counter({ block }: Props<'counter'>) {
  const { data, play, campaign } = useRender();
  const { resource, label, start, max } = block.params;
  // A shared resource of the hub (« @pack/id ») shows with the same name and starting value.
  const linked = resource ? (findResource(data, resource) ?? findCrossResource(campaign, resource)) : undefined;
  const value = start ?? linked?.start;
  const k = `res:${resource || block.id}`;
  const count = useCount(k, value ?? 0);
  // The printed « (sur 10) » is the component's; the limit in play may also come from the element (PV: up to PV max).
  const element = resource ? findElement(data, resource) : undefined;
  const top = max ?? (element && maxValue(element, (id) => inPlay(play, data, id)));
  const step = (d: number) => play?.set(k, Math.max(0, top !== undefined && d > 0 ? Math.max(count, Math.min(top, count + d)) : count + d));
  return (
    <div class="counter" {...useBlockAttrs(block)}>
      <span>
        {label.trim() || linked?.name || ''}
        {max != null ? ` (sur ${max})` : ''}
      </span>
      <CounterValue count={count} value={value} step={step} />
    </div>
  );
}

/** Value of a counter: printed, or changed with − and + in test mode. */
function CounterValue({ count, value, step }: { count: number; value?: number; step: (d: number) => void }) {
  const { play } = useRender();
  return (
    <>
      {play ? (
        <span class="counter-play">
          <button type="button" class="play-step" aria-label="Retirer 1" onClick={() => step(-1)}>
            −
          </button>
          <span class="counter-value" aria-live="polite">
            {count}
          </span>
          <button type="button" class="play-step" aria-label="Ajouter 1" onClick={() => step(1)}>
            +
          </button>
        </span>
      ) : (
        <span class="counter-value">{value ?? ''}</span>
      )}
    </>
  );
}

/** One element of a copy, as the flap shows it by itself. */
function MemberLine({ id }: { id: string }) {
  const { data, play } = useRender();
  const element = findElement(data, id);
  const start = element ? startValue(element) : 0;
  const count = useCount(`res:${id}`, start);
  if (!element) return null;
  const name = plainName(element);
  if (element.kind === 'boxes')
    return (
      <div class="track-row">
        <span>{name}</span>
        <Boxes count={element.boxes} k={`res:${id}`} row={element} />
      </div>
    );
  if (element.kind === 'check')
    return (
      <div class="check">
        <Tick k={`check:element:${id}`} cls="check-box" ticked={start > 0} />
        <span>
          {name}
          {element.reminder && <small>{element.reminder}</small>}
        </span>
      </div>
    );
  const top = maxValue(element, (other) => inPlay(play, data, other));
  const step = (d: number) => play?.set(`res:${id}`, Math.max(0, top !== undefined && d > 0 ? Math.max(count, Math.min(top, count + d)) : count + d));
  return (
    <div class="counter">
      <span>
        {name}
        {element.kind === 'gauge' && !element.maxOf && element.max != null ? ` (sur ${element.max})` : ''}
      </span>
      <CounterValue count={count} value={start} step={step} />
    </div>
  );
}

/** The line where the player writes a name: that of a recruit, or of who holds a post. */
function NameLine({ k, label }: { k: string; label: string }) {
  const { play } = useRender();
  if (!play) return <span class="name-line" />;
  const value = play.get(k);
  return <input class="name-line" aria-label={label} value={typeof value === 'string' ? value : ''} onInput={(e) => play.set(k, e.currentTarget.value)} />;
}

function GroupSheet({ block }: Props<'groupSheet'>) {
  const { data } = useRender();
  const group = findElement(data, block.params.group);
  return (
    <div class="group-sheet" {...useBlockAttrs(block)}>
      {group?.kind === 'group' ? (
        group.copies?.map((c) => (
          <div class="group-copy" key={c.id}>
            <div class="group-copy-name">{c.name.trim() || <NameLine k={copyNameKey(c)} label={`Nom : ${copyName(group, c)}`} />}</div>
            {group.members?.map((m) => <MemberLine key={m.id} id={aimAt(m.id, c.id)} />)}
          </div>
        ))
      ) : (
        <div class="group-copy">
          <div class="group-copy-name">
            <span class="name-line" />
          </div>
        </div>
      )}
    </div>
  );
}

function Slot({ block }: Props<'slot'>) {
  const { data, play } = useRender();
  const slot = block.params.slot ? findElement(data, block.params.slot) : undefined;
  const group = slot?.group ? findElement(data, slot.group) : undefined;
  const label = block.params.label.trim() || slot?.name || '';
  const k = `slot:${slot?.id ?? block.id}`;
  const holder = group?.copies?.find((c) => c.id === slot!.holder);
  return (
    <div class="slot" {...useBlockAttrs(block)}>
      <span class="slot-label">{label} :</span>
      {group && play ? (
        <select class="name-line" aria-label={label} value={String(play.get(k) ?? holder?.id ?? '')} onChange={(e) => play.set(k, e.currentTarget.value)}>
          <option value="">—</option>
          {group.copies?.map((c) => (
            <option key={c.id} value={c.id}>
              {playedName(play, group, c)}
            </option>
          ))}
        </select>
      ) : holder ? (
        <span class="name-line">{copyName(group!, holder)}</span>
      ) : (
        <NameLine k={k} label={label} />
      )}
    </div>
  );
}

function Checkbox({ block }: Props<'checkbox'>) {
  const { data, numbers } = useRender();
  const { ref, label, reminder } = block.params;
  const name = (ref && refName(data, ref)) || label;
  const note = showRefs(reminder.trim() || (ref ? refReminder(data, ref) : ''), numbers);
  return (
    <div class="check" {...useBlockAttrs(block)}>
      <Tick k={`check:${ref ? `${ref.kind}:${ref.id}` : block.id}`} cls="check-box" ticked={ref?.kind === 'element' && !!findResource(data, ref.id)?.start} />
      <span>
        {ref && refName(data, ref) ? (
          name
        ) : (
          <Editable block={block} path="label">
            {name}
          </Editable>
        )}
        {note && <small>{note}</small>}
      </span>
    </div>
  );
}

// ---- Chemise ----

function PackNumber({ block }: Props<'packNumber'>) {
  const { pack } = useRender();
  return (
    <p class="pack-number" {...useBlockAttrs(block)}>
      {pack.numberLabel}
    </p>
  );
}

function Synopsis({ block }: Props<'synopsis'>) {
  const { pack } = useRender();
  return (
    <p class="synopsis" {...useBlockAttrs(block)}>
      {pack.synopsis}
    </p>
  );
}

function TechSheet({ block }: Props<'techSheet'>) {
  const { pack } = useRender();
  return (
    <p class="tech-sheet" {...useBlockAttrs(block)}>
      {pack.techSheet}
    </p>
  );
}

function DefeatBox({ block }: Props<'defeatBox'>) {
  const { data } = useRender();
  const box = data.defeats.find((d) => d.id === block.params.defeat);
  return (
    <div class="defeat-box" {...useBlockAttrs(block)}>
      <h3>
        <span class="box-symbol">{box?.symbol ?? '?'}</span>
        {box?.title ?? 'Encart introuvable'}
      </h3>
      {box?.text.map((p, i) => (
        <p key={i}>
          <RichText value={p} />
        </p>
      ))}
    </div>
  );
}

function NextPack({ block }: Props<'nextPack'>) {
  const { number, title, text } = block.params;
  const words = wordsOf(useRender().data);
  return (
    <div class="next-pack" {...useBlockAttrs(block)}>
      <h3>
        {words.pack} {number} ·{' '}
        <Editable block={block} path="title">
          {title}
        </Editable>
      </h3>
      {!isEmpty(text) && (
        <p>
          <Editable block={block} path="text" rich>
            <RichText value={text} />
          </Editable>
        </p>
      )}
    </div>
  );
}

function EchoLine({ block }: Props<'echoLine'>) {
  const { data, play } = useRender();
  const echo = data.echoes.find((e) => e.id === block.params.echo);
  // Played: one outcome at a time; ticking another one changes it, ticking it again erases it.
  const k = echoKey(block.params.echo);
  const single: PlayState | undefined = play && {
    get: (o) => play.get(k) === o,
    set: (o, on) => play.set(k, on ? o : ''),
  };
  return (
    <div class="echo-line" {...useBlockAttrs(block)}>
      <span>{echo?.subject ?? 'Écho introuvable'}</span>
      <span class="echo-outcomes">
        {echo?.outcomes.map((o, i) => (
          <span key={i} class="check">
            <Tick k={o} cls="check-box" play={single} />
            {o}
          </span>
        ))}
      </span>
    </div>
  );
}

function SortColumns({ block }: Props<'sortColumns'>) {
  return (
    <div class="sort-columns" {...useBlockAttrs(block)}>
      {block.params.columns.map((c, i) => (
        <div key={i}>
          <h4>
            <Editable block={block} path={`columns.${i}.title`}>
              {c.title}
            </Editable>
          </h4>
          <ul>
            {c.items.map((item, j) => (
              <li key={j}>
                <Editable block={block} path={`columns.${i}.items.${j}`} rich>
                  <RichText value={item} />
                </Editable>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Pocket({ block }: Props<'pocket'>) {
  const { sheetName, sheetText, title, text } = block.params;
  return (
    <div class="pocket" {...useBlockAttrs(block)}>
      <div class="pocket-sheet">
        <b>
          <Editable block={block} path="sheetName">
            {sheetName}
          </Editable>
        </b>
        <Editable block={block} path="sheetText">
          {useRefs(sheetText)}
        </Editable>
      </div>
      <div class="pocket-front">
        {title && (
          <>
            <b>
              <Editable block={block} path="title">
                {title}
              </Editable>
            </b>
            <br />
          </>
        )}
        <Editable block={block} path="text">
          {text}
        </Editable>
      </div>
    </div>
  );
}

function FreeText({ block }: Props<'freeText'>) {
  const { placeholder, lines } = block.params;
  return (
    <div class="free-text-line" {...useBlockAttrs(block)}>
      <PlayText k={`text:${block.id}`} cls="free-text" placeholder={placeholder} style={{ '--lines': String(Math.max(1, lines)) }}>
        <Editable block={block} path="placeholder">
          {placeholder}
        </Editable>
      </PlayText>
    </div>
  );
}

// ---- Rabat personnage ----

function TraitBox({ block }: Props<'traitBox'>) {
  return (
    <div class="trait-box" {...useBlockAttrs(block)}>
      <PlayText k={`text:${block.id}`} cls="trait-text" bare placeholder={block.params.placeholder}>
        <Editable block={block} path="placeholder">
          {block.params.placeholder}
        </Editable>
      </PlayText>
    </div>
  );
}

function Gauge({ block }: Props<'gauge'>) {
  const { data, play } = useRender();
  const { counter, color } = block.params;
  // A gauge of the character sheet knows its maximum.
  const element = findElement(data, counter);
  const max = (element && element.kind !== 'value' ? maxValue(element, (id) => inPlay(play, data, id)) : undefined) ?? block.params.max;
  const value = useCount(`res:${counter}`, findResource(data, counter)?.start ?? 0);
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div class={`gauge gauge--${color}`} {...useBlockAttrs(block)}>
      <i style={{ width: `${ratio * 100}%` }} />
    </div>
  );
}

function HelpBox({ block }: Props<'helpBox'>) {
  const { text, button } = block.params;
  return (
    <div class="help-box" {...useBlockAttrs(block)}>
      {text.map((line, i) => (
        <span key={i}>
          {i > 0 && <br />}
          <Editable block={block} path={`text.${i}`} rich>
            <RichText value={line} />
          </Editable>
        </span>
      ))}
      {button && (
        <>
          <br />
          <span class="help-button">
            <Editable block={block} path="button">
              {button}
            </Editable>
          </span>
        </>
      )}
    </div>
  );
}

// ---- Hub ----

/**
 * Button of a renvoi: opens its face in test mode and in the web export.
 * `print`: in print, the button gives way to « → Feuille 7, recto ».
 */
function LinkButton({ target, label, cls = 'mini-button', print, disabled }: { target: string; label: ComponentChildren; cls?: string; print?: boolean; disabled?: boolean }) {
  const { faces, goto, openPack } = useRender();
  const parsed = parseTarget(target);
  const printed = print ? faces?.names.get(target) : undefined;
  const follow =
    disabled || !parsed ? undefined : parsed.kind === 'face' && goto ? () => goto(parsed.sheet, parsed.face) : parsed.kind === 'pack' && openPack ? () => openPack(parsed.pack) : undefined;
  const open = follow
    ? (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        follow();
      }
    : undefined;
  return (
    <span class={printed ? 'link link--print' : 'link'}>
      {open ? (
        <button type="button" class={cls} onClick={open}>
          {label}
        </button>
      ) : (
        <span class={cls}>{label}</span>
      )}
      {printed && <span class="link-print">→ {printed}</span>}
    </span>
  );
}

function LocationHeader({ block }: Props<'locationHeader'>) {
  const { data } = useRender();
  const { sheet, faceIndex } = useFace();
  const location = data.locations.find((l) => l.id === block.params.location) ?? (sheet && sheetLocation({ data }, sheet));
  const recto = faceIndex === 0;
  const words = wordsOf(data);
  return (
    <p class="day-header location-header" {...useBlockAttrs(block)}>
      {words.place} {location?.number ?? '?'} · {recto ? words.firstVisit : words.nextVisits}
      {recto && location && (
        <>
          {' '}
          <span class="defeat-badge">{words.defeat} {location.defeatSymbol}</span>
        </>
      )}
    </p>
  );
}

function LocationIndex({ block }: Props<'locationIndex'>) {
  const { data, faces, locked } = useRender();
  const chosen = block.params.locations;
  const locations = (chosen.length ? data.locations.filter((l) => chosen.includes(l.id)) : data.locations).slice().sort((a, b) => a.number - b.number);
  // The symbol is shown where it differs from the usual one (the first encart).
  const usual = data.defeats[0]?.symbol;
  return (
    <div class="location-index" {...useBlockAttrs(block)}>
      {locations.map((l) => {
        const sheet = faces?.locationSheets.get(l.id);
        const condition = lockDayLabel(data, l);
        const closed = locked?.(l) ?? false;
        return (
          <div class={`location-row${closed ? ' location-row--locked' : ''}`} key={l.id} title={closed ? 'Verrouillé pour l’instant' : undefined}>
            <span class="check">
              <Tick k={`visited:${l.id}`} cls="check-box" />
              <span>
                {l.number} · {l.shortName?.trim() || l.name}
                {l.defeatSymbol !== usual ? ` ${l.defeatSymbol}` : ''}
                {condition ? ` (${condition})` : ''}
              </span>
            </span>
            <span class="location-links">
              <LinkButton target={sheet ? faceTarget(sheet, 0) : ''} label="Recto" disabled={closed} />
              <LinkButton target={sheet ? faceTarget(sheet, 1) : ''} label="Verso" disabled={closed} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

function DaySlots({ block }: Props<'daySlots'>) {
  const { title, slots, instruction } = block.params;
  return (
    <div class="day-slots" {...useBlockAttrs(block)}>
      {title && (
        <h3 class="section-title">
          <Editable block={block} path="title">
            {title}
          </Editable>
        </h3>
      )}
      {slots.map((slot, i) => (
        <span class="check" key={i}>
          <Tick k={`slot:${block.id}:${i}`} cls="check-box" />
          {slot}
        </span>
      ))}
      {instruction && (
        <p class="face-note">
          <Editable block={block} path="instruction">
            {instruction}
          </Editable>
        </p>
      )}
    </div>
  );
}

function Calendar({ block }: Props<'calendar'>) {
  const { data, faces } = useRender();
  const words = wordsOf(data);
  const last = Math.max(0, ...data.events.map((e) => e.day));
  const days = Array.from({ length: last }, (_, i) => i + 1);
  return (
    <table class="shop shop--effects calendar" {...useBlockAttrs(block)}>
      <thead>
        <tr>
          <th>{words.day}</th>
          <th>{words.beforeVisit}</th>
          <th>Effet</th>
        </tr>
      </thead>
      <tbody>
        {days.map((day) => {
          const events = data.events.filter((e) => e.day === day);
          return (
            <tr key={day}>
              <td>{day}</td>
              <td>
                {events.length
                  ? events.map((e) => {
                      const sheet = faces?.eventSheets.get(e.id);
                      return <LinkButton key={e.id} target={sheet ? faceTarget(sheet, 0) : ''} label={`${e.code.trim() ? `${e.code.trim()} · ` : ''}${e.name}`} />;
                    })
                  : '—'}
              </td>
              <td>{events.length ? events.map((e) => e.summary).join(' ; ') : block.params.freeDay}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function NumberedItems({ block, items, path, first }: { block: Block; items: NumberedItem[]; path: string; first?: ComponentChildren }) {
  return (
    <ol class="numbered-list">
      {items.map((item, i) => (
        <li key={i}>
          {item.lead && (
            <>
              <b>
                <Editable block={block} path={`${path}.${i}.lead`}>
                  {item.lead}
                </Editable>
              </b>{' '}
            </>
          )}
          <Editable block={block} path={`${path}.${i}.text`} rich>
            <RichText value={item.text} />
          </Editable>
          {i === 0 && first}
        </li>
      ))}
    </ol>
  );
}

function NumberedList({ block }: Props<'numberedList'>) {
  return (
    <div class="numbered" {...useBlockAttrs(block)}>
      <NumberedItems block={block} items={block.params.items} path="items" />
    </div>
  );
}

function ExpeditionChoice({ block }: Props<'expeditionChoice'>) {
  const { data } = useRender();
  const { expeditions: chosen, steps, fallback } = block.params;
  const words = wordsOf(data);
  const offered = data.expeditions
    .map((e, i) => ({ e, rank: i + 1 }))
    .filter(({ e }) => !chosen.length || chosen.includes(e.id));
  const buttons = (
    <span class="expedition-links">
      {offered.map(({ e, rank }) => (
        <LinkButton key={e.id} target={e.pack ? packTarget(e.pack) : ''} label={`${e.title || words.expedition} · ${words.expedition} ${rank}`} />
      ))}
    </span>
  );
  return (
    <div class="expedition-choice" {...useBlockAttrs(block)}>
      <NumberedItems block={block} items={steps} path="steps" first={buttons} />
      {!isEmpty(fallback) && (
        <p class="face-note">
          <Editable block={block} path="fallback" rich>
            <RichText value={fallback} />
          </Editable>
        </p>
      )}
    </div>
  );
}

function FaceLink({ block }: Props<'faceLink'>) {
  const { faces } = useRender();
  const { target, label } = block.params;
  const text = label.trim() || faces?.names.get(target) || 'Renvoi';
  return (
    <p class="face-link" {...useBlockAttrs(block)}>
      <LinkButton target={target} label={text} print />
    </p>
  );
}

function LockNotice({ block }: Props<'lockNotice'>) {
  const { data } = useRender();
  const { sheet } = useFace();
  const location = sheet && sheetLocation({ data }, sheet);
  const text = block.params.text.trim() || lockNoticeText(data, location) || 'Verrouillée.';
  return (
    <p class="lock-notice" {...useBlockAttrs(block)}>
      {text}
    </p>
  );
}

function TierTable({ block }: Props<'tierTable'>) {
  const { data } = useRender();
  const { value, label, header, tiers } = block.params;
  const name = label.trim() || data.tracks.find((t) => t.id === value)?.name || data.resources.find((r) => r.id === value)?.name || 'Palier';
  return (
    <table class="shop shop--effects tier-table" {...useBlockAttrs(block)}>
      <thead>
        <tr>
          <th>{name}</th>
          <th>{header}</th>
        </tr>
      </thead>
      <tbody>
        {tiers.map((t, i) => (
          <tr key={i}>
            <td>
              <b>{t.range}</b>
            </td>
            <td>
              <Editable block={block} path={`tiers.${i}.effect`} rich>
                <RichText value={t.effect} />
              </Editable>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LocationChange({ block }: Props<'locationChange'>) {
  const { campaign } = useRender();
  const { title, note, entries } = block.params;
  const nameOf = (key: string) => {
    const ref = parseCrossKey(key);
    const location = ref ? campaign?.packs.get(ref.pack)?.data.locations.find((l) => l.id === ref.id) : undefined;
    return location ? location.shortName?.trim() || location.name : '?';
  };
  return (
    <div class="location-change" {...useBlockAttrs(block)}>
      {title && (
        <h3 class="section-title">
          <Editable block={block} path="title">
            {title}
          </Editable>
        </h3>
      )}
      {note && (
        <p class="face-note">
          <Editable block={block} path="note">
            {note}
          </Editable>
        </p>
      )}
      <ul>
        {entries.map((e, i) => (
          <li key={i}>
            <b>{e.label.trim() || nameOf(e.location)}</b> : {e.condition.trim() ? `${e.condition.trim()}, ` : ''}
            <Editable block={block} path={`entries.${i}.text`} rich>
              <RichText value={e.text} />
            </Editable>
          </li>
        ))}
      </ul>
    </div>
  );
}

const VIEWS: { [T in Block['type']]: (props: Props<T>) => ComponentChildren } = {
  dayHeader: DayHeader,
  pageTitle: PageTitle,
  lede: Lede,
  step: Step,
  paragraph: Paragraph,
  list: List,
  illustration: Illustration,
  turnHint: TurnHint,
  faceNote: FaceNote,
  choice: Choice,
  resultTable: ResultTable,
  shop: Shop,
  consequences: Consequences,
  endBanner: EndBanner,
  nightList: NightList,
  cardChoice: CardChoice,
  rulesBox: RulesBox,
  track: Track,
  enemy: Enemy,
  sectionTitle: SectionTitle,
  columnBreak: ColumnBreak,
  counter: Counter,
  checkbox: Checkbox,
  packNumber: PackNumber,
  synopsis: Synopsis,
  techSheet: TechSheet,
  defeatBox: DefeatBox,
  nextPack: NextPack,
  echoLine: EchoLine,
  sortColumns: SortColumns,
  pocket: Pocket,
  freeText: FreeText,
  traitBox: TraitBox,
  gauge: Gauge,
  helpBox: HelpBox,
  slot: Slot,
  groupSheet: GroupSheet,
  locationHeader: LocationHeader,
  locationIndex: LocationIndex,
  daySlots: DaySlots,
  calendar: Calendar,
  expeditionChoice: ExpeditionChoice,
  numberedList: NumberedList,
  faceLink: FaceLink,
  lockNotice: LockNotice,
  tierTable: TierTable,
  locationChange: LocationChange,
};

export function BlockView({ block }: { block: Block }) {
  const View = VIEWS[block.type] as (props: { block: Block }) => ComponentChildren;
  return <View block={block} />;
}
