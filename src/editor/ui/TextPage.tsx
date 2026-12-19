/**
 * Texte du pack: every text of the pack in the order of the tree, without
 * the layout, for proofreading; search and replace across the whole pack;
 * the French typography pass.
 */
import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { refNumbers } from '../../model/refs';
import type { InlineContext } from '../../model/richtext';
import {
  collectTexts,
  findMatches,
  fromSegments,
  replaceMatches,
  segmentsOf,
  typographyChanges,
  type Match,
  type SearchOptions,
  type Segment,
  type TextEntry,
} from '../../model/texts';
import * as actions from '../actions';
import { autoTypography, setAutoTypography } from '../typing';
import { campaignIndexOf, useStore } from '../store';

/** Asks the search field of the page, when shown, to take the focus (Ctrl+Maj+F). */
export function requestSearchFocus(): void {
  window.dispatchEvent(new Event('editeur:search-focus'));
}

interface Found {
  entry: TextEntry;
  segments: Segment[];
  matches: Match[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Opens what holds a text: its component on its face, the pack sheet or the pack data. */
function open(entry: TextEntry): void {
  const { owner } = entry;
  if (owner.kind === 'block') actions.selectBlock(owner.id);
  else if (owner.kind === 'data') {
    actions.closePage();
    actions.showData();
  } else actions.showPack();
}

/** A text as read: marks, inline components in their charter style, matches highlighted. */
function Segments({ segments, matches }: { segments: Segment[]; matches: Match[] }) {
  return (
    <>
      {segments.map((seg, i) => {
        const ms = matches.filter((m) => m.segment === i);
        const parts: ComponentChildren[] = [];
        let at = 0;
        for (const m of ms) {
          if (m.start > at) parts.push(seg.text.slice(at, m.start));
          parts.push(
            <mark key={m.start} class={m.editable ? undefined : 'text-mark--locked'}>
              {seg.text.slice(m.start, m.end)}
            </mark>,
          );
          at = m.end;
        }
        if (at < seg.text.length) parts.push(seg.text.slice(at));
        let node: ComponentChildren = parts;
        if (seg.marks?.includes('bold')) node = <b>{node}</b>;
        if (seg.marks?.includes('italic')) node = <i>{node}</i>;
        return seg.editable ? (
          <span key={i}>{node}</span>
        ) : (
          <span key={i} class={seg.cls}>
            {node}
          </span>
        );
      })}
    </>
  );
}

export function TextPage() {
  const pack = useStore((s) => s.history.present);
  const [opts, setOpts] = useState<SearchOptions>({ query: '', matchCase: false, matchAccents: false, wholeWord: false });
  const [replacement, setReplacement] = useState('');
  const [auto, setAuto] = useState(autoTypography());
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focus = () => {
      search.current?.focus();
      search.current?.select();
    };
    focus();
    window.addEventListener('editeur:search-focus', focus);
    return () => window.removeEventListener('editeur:search-focus', focus);
  }, []);

  const campaign = useStore((s) => campaignIndexOf(s));
  const ctx: InlineContext = useMemo(() => ({ data: pack.data, numbers: refNumbers(pack), packTitle: pack.title, campaign }), [pack, campaign]);
  const entries = useMemo(() => collectTexts(pack), [pack]);
  const found: Found[] = useMemo(
    () =>
      entries.map((entry) => {
        const segments = segmentsOf(entry.value, ctx);
        return { entry, segments, matches: findMatches(segments, opts) };
      }),
    [entries, ctx, opts],
  );
  const typography = useMemo(() => typographyChanges(pack), [pack]);

  const searching = opts.query.trim() !== '';
  const shown = searching ? found.filter((f) => f.matches.length) : found;
  const total = shown.reduce((n, f) => n + f.matches.length, 0);
  const replaceable = (f: Found) => (f.entry.common ? 0 : f.matches.filter((m) => m.editable).length);
  const canReplace = shown.reduce((n, f) => n + replaceable(f), 0);
  const locked = total - canReplace;

  const replaceIn = (list: Found[]) => {
    const changes = list
      .filter((f) => replaceable(f))
      .map((f) => ({ entry: f.entry, value: fromSegments(replaceMatches(f.segments, f.matches, replacement), f.entry.value) }));
    const n = list.reduce((k, f) => k + replaceable(f), 0);
    if (actions.replaceTexts(changes)) actions.notify(`${plural(n, 'occurrence remplacée', 'occurrences remplacées')} dans ${plural(changes.length, 'texte')}. Ctrl+Z pour annuler.`);
  };

  const fixTypography = () => {
    if (actions.replaceTexts(typography)) actions.notify(`Typographie corrigée dans ${plural(typography.length, 'texte')}. Ctrl+Z pour annuler.`);
  };

  const copyAll = () => {
    let group = '';
    const lines: string[] = [];
    for (const f of found) {
      if (f.entry.group !== group) {
        group = f.entry.group;
        lines.push('', `== ${group} ==`, '');
      }
      lines.push(f.segments.map((s) => s.text).join(''));
    }
    void navigator.clipboard?.writeText(lines.join('\n').trim()).then(
      () => actions.notify('Tout le texte du pack est copié : colle-le dans ton correcteur.'),
      () => actions.notify('La copie a été refusée par le navigateur.', 'error'),
    );
  };

  const set = (patch: Partial<SearchOptions>) => setOpts((o) => ({ ...o, ...patch }));
  let lastGroup = '';

  return (
    <div class="page">
      <section class="text-page" aria-label="Texte du pack">
        <h2>Texte du pack</h2>
        <p class="lede">
          Tous les textes du pack, sans la mise en page, dans l'ordre de l'arborescence : pour relire, chercher et remplacer. Clique un texte
          pour ouvrir son composant.
        </p>

        <div class="text-tools" role="search">
          <label class="text-field">
            Rechercher
            <input
              ref={search}
              type="search"
              value={opts.query}
              placeholder="Mot ou expression"
              onInput={(e) => set({ query: e.currentTarget.value })}
              onKeyDown={(e) => e.key === 'Escape' && set({ query: '' })}
            />
          </label>
          <label class="text-field">
            Remplacer par
            <input type="text" value={replacement} placeholder="(rien : supprime)" onInput={(e) => setReplacement(e.currentTarget.value)} />
          </label>
          <button type="button" disabled={!canReplace} onClick={() => replaceIn(shown)} title="Un seul pas d'annulation pour tout le pack">
            Tout remplacer{canReplace ? ` (${canReplace})` : ''}
          </button>
          <div class="text-options">
            <label>
              <input type="checkbox" checked={opts.matchCase} onChange={(e) => set({ matchCase: e.currentTarget.checked })} /> Majuscules exactes
            </label>
            <label>
              <input type="checkbox" checked={opts.matchAccents} onChange={(e) => set({ matchAccents: e.currentTarget.checked })} /> Accents exacts
            </label>
            <label>
              <input type="checkbox" checked={opts.wholeWord} onChange={(e) => set({ wholeWord: e.currentTarget.checked })} /> Mot entier
            </label>
          </div>
        </div>

        <p class="checks-summary" aria-live="polite">
          {searching
            ? total
              ? `${plural(total, 'occurrence')} dans ${plural(shown.length, 'texte')}.`
              : 'Aucune occurrence.'
            : `${plural(entries.length, 'texte')}.`}
          {searching && locked > 0 && (
            <span class="text-locked-note">
              {' '}
              {plural(locked, 'occurrence')} dans des composants en ligne, des renvois ou le rabat personnage commun : à changer dans les Données du
              pack ou sur le rabat (surlignées en gris).
            </span>
          )}
        </p>

        <details class="text-typo">
          <summary>
            Typographie française{' '}
            <small>{typography.length ? `· ${plural(typography.length, 'texte')} à corriger` : '· rien à corriger'}</small>
          </summary>
          <p>
            Espace insécable avant « ; : ! ? » et à l'intérieur des guillemets, guillemets « » à la place de "…", points de suspension « … » à la
            place de « ... ». L'espace insécable a la largeur d'une espace ordinaire : seules les coupures de ligne changent. Les apostrophes
            restent telles que tapées.
          </p>
          <label>
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => {
                setAutoTypography(e.currentTarget.checked);
                setAuto(e.currentTarget.checked);
              }}
            />{' '}
            Corriger pendant la saisie
          </label>{' '}
          <button type="button" disabled={!typography.length} onClick={fixTypography}>
            Corriger tout le pack{typography.length ? ` (${plural(typography.length, 'texte')})` : ''}
          </button>
        </details>

        <div class="text-actions">
          <button type="button" class="small" onClick={copyAll} title="Pour un correcteur orthographique ou une relecture hors de l'éditeur">
            Copier tout le texte
          </button>
        </div>

        {shown.length > 0 && (
          <div class="text-list">
            {shown.map((f) => {
              const head = f.entry.group !== lastGroup ? f.entry.group : '';
              lastGroup = f.entry.group;
              const n = replaceable(f);
              return (
                <Fragment key={f.entry.key}>
                  {head && <h3>{head}</h3>}
                  <div class="text-entry" style={{ marginInlineStart: `${f.entry.depth * 1.25}rem` }}>
                    <button type="button" class="text-entry-open" onClick={() => open(f.entry)} title="Ouvrir le composant">
                      <span class="text-entry-label">
                        {f.entry.label}
                        {f.entry.common ? ' · commun à tous les packs' : ''}
                      </span>
                      <span class="text-entry-text" lang="fr">
                        <Segments segments={f.segments} matches={f.matches} />
                      </span>
                    </button>
                    {searching && n > 0 && (
                      <button type="button" class="small text-entry-replace" onClick={() => replaceIn([f])}>
                        Remplacer{n > 1 ? ` (${n})` : ''}
                      </button>
                    )}
                  </div>
                </Fragment>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
