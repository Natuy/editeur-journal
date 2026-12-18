/**
 * Rendering of every component of the catalogue. The markup depends only on
 * the parameters; the look comes from components.css. This rendering is
 * shared by the editor preview, printing and (later) the test mode and the
 * web export.
 */
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { NIGHT_STATUS_LABELS } from '../model/catalog';
import { isEmpty } from '../model/richtext';
import type { Block, BlockOf, NightRow } from '../model/types';
import { useRender } from './context';
import { RichText } from './RichText';
import { sanitizeSvg } from './svg';

type Props<T extends Block['type']> = { block: BlockOf<T> };

/** Attributes every block root carries: its id, and the selection marker. */
function useBlockAttrs(block: Block) {
  const { selectedId } = useRender();
  return {
    'data-block-id': block.id,
    'data-selected': selectedId === block.id ? '' : undefined,
  };
}

function Children({ blocks }: { blocks?: Block[] }) {
  return <>{blocks?.map((b) => <BlockView key={b.id} block={b} />)}</>;
}

function DayHeader({ block }: Props<'dayHeader'>) {
  const { day, subtitle, environmentIcon, environmentName, defeatSymbol } = block.params;
  const env = environmentName.trim();
  return (
    <p class="day-header" {...useBlockAttrs(block)}>
      Jour {day}
      {subtitle ? ` · ${subtitle}` : ''}
      {env ? (subtitle ? ' ' : ' · ') : ''}
      {env && <span class="env-badge">{[environmentIcon.trim(), env].filter(Boolean).join(' ')}</span>}{' '}
      <span class="defeat-badge">0 PV : encart {defeatSymbol}</span>
    </p>
  );
}

function PageTitle({ block }: Props<'pageTitle'>) {
  return <h2 {...useBlockAttrs(block)}>{block.params.text}</h2>;
}

function Lede({ block }: Props<'lede'>) {
  return (
    <p class="lede" {...useBlockAttrs(block)}>
      <RichText value={block.params.text} />
    </p>
  );
}

function Step({ block }: Props<'step'>) {
  const { numbers } = useRender();
  return (
    <div class="step" {...useBlockAttrs(block)}>
      <b class="step-number">{numbers.get(block.id) ?? '?'}</b>
      <h3 class="step-title">{block.params.title}</h3>
      <Children blocks={block.children} />
    </div>
  );
}

function Paragraph({ block }: Props<'paragraph'>) {
  return (
    <p {...useBlockAttrs(block)}>
      <RichText value={block.params.text} />
    </p>
  );
}

function List({ block }: Props<'list'>) {
  return (
    <ul {...useBlockAttrs(block)}>
      {block.params.items.map((item, i) => (
        <li key={i}>
          <RichText value={item} />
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
      <RichText value={block.params.text} />
    </p>
  );
}

function FaceNote({ block }: Props<'faceNote'>) {
  return (
    <p class="face-note" {...useBlockAttrs(block)}>
      {block.params.text}
    </p>
  );
}

function Choice({ block }: Props<'choice'>) {
  const { prompt, options, passOption } = block.params;
  return (
    <div class="choice" {...useBlockAttrs(block)}>
      {!isEmpty(prompt) && (
        <p>
          <RichText value={prompt} />
        </p>
      )}
      <ul>
        {options.map((o, i) => (
          <li key={i}>
            {o.label && (
              <>
                <b>{o.label}</b> :{' '}
              </>
            )}
            <RichText value={o.text} />
          </li>
        ))}
        {!isEmpty(passOption) && (
          <li>
            <RichText value={passOption} />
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
            <b>{r.range} :</b> <RichText value={r.text} />
          </li>
        ))}
      </ul>
      {!isEmpty(reroll) && (
        <p>
          <RichText value={reroll} />
        </p>
      )}
    </div>
  );
}

function Shop({ block }: Props<'shop'>) {
  return (
    <table class="shop" {...useBlockAttrs(block)}>
      <tbody>
        {block.params.items.map((item, i) => (
          <tr key={i}>
            <td>
              {item.name}
              {item.detail ? ` (${item.detail})` : ''}
            </td>
            <td>{item.price}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Consequences({ block }: Props<'consequences'>) {
  return (
    <div class="consequences" {...useBlockAttrs(block)}>
      <h3>↻ {block.params.title}</h3>
      <Children blocks={block.children} />
    </div>
  );
}

function EndBanner({ block }: Props<'endBanner'>) {
  return (
    <div class="end-banner" {...useBlockAttrs(block)}>
      <strong>☾ {block.params.title}</strong>
      <span>{block.params.instruction}</span>
    </div>
  );
}

function NightRowView({ row }: { row: NightRow }) {
  return (
    <div class="night-row">
      <span class="night-box" />
      <span>
        {row.action} <small class={`night-status night-status--${row.status}`}>{NIGHT_STATUS_LABELS[row.status]}</small>
      </span>
      <em>{row.effect}</em>
    </div>
  );
}

/** Rows in order; consecutive « l'un ou l'autre » rows are grouped. */
function nightEntries(rows: NightRow[]): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let group: NightRow[] = [];
  const flush = () => {
    if (group.length) {
      out.push(
        <div class="night-pair" key={`g${out.length}`}>
          {group.map((r, i) => <NightRowView key={i} row={r} />)}
        </div>,
      );
    }
    group = [];
  };
  rows.forEach((row, i) => {
    if (row.status === 'either') {
      group.push(row);
    } else {
      flush();
      out.push(<NightRowView key={`r${i}`} row={row} />);
    }
  });
  flush();
  return out;
}

function NightList({ block }: Props<'nightList'>) {
  const { rows, questTitle } = block.params;
  const common = rows.filter((r) => !r.quest);
  const quest = rows.filter((r) => r.quest);
  return (
    <div class="night-list" {...useBlockAttrs(block)}>
      {nightEntries(common)}
      {quest.length > 0 && <div class="night-quest">Si {questTitle || 'quête'} :</div>}
      {nightEntries(quest)}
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
};

export function BlockView({ block }: { block: Block }) {
  const View = VIEWS[block.type] as (props: { block: Block }) => ComponentChildren;
  return <View block={block} />;
}
