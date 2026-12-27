/**
 * Form fields of the parameter panel, generated from the fields each
 * component declares in the catalogue.
 */
import type { Editor } from '@tiptap/core';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { DataSource, Field } from '../../model/catalog';
import { columnWidthMm, PRINT, TEMPLATES, type Template } from '../../config/formats';
import { checkResolution, type ResolutionCheck } from '../../layout/resolution';
import { crossKey, parseCrossKey, sharedResources, type CampaignIndex } from '../../model/campaign';
import { playerResources, refTargets } from '../../model/data';
import { faceTargets } from '../../model/hub';
import { findBlock, packFormat } from '../../model/pack';
import { baseId, findElement, sheetElements, testable } from '../../model/player';
import { DeclareElement, ElementSelect } from './ElementSelect';
import { linkText, refIndex, refNumbers, showRefs } from '../../model/refs';
import type { DataRef, Pack, RichText } from '../../model/types';
import { ACCEPTED_IMAGES, assetPath, makeAsset } from '../assets';
import { createRichTextEditor, insertKeyword, insertTest, setEditorContext, startSuggestion, syncEditor } from '../richtext-editor';
import { campaignIndexOf, getState, pack, setState, useStore } from '../store';
import { notify } from '../actions';
import { typeset } from '../typing';

/** Change callback: the new value, and a key naming the edited field (to merge typing in the undo history). */
type OnChange<T> = (value: T, fieldKey: string) => void;

/** A short value chosen among suggestions (symbols) or typed: one button per suggestion, then the field. */
function SuggestField(props: { label: string; value: string; suggestions: string[]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <div class="suggest-row" role="group" aria-label={props.label}>
        {props.suggestions.map((s) => (
          <button key={s} type="button" class={`small suggest-chip${s === props.value ? ' current' : ''}`} aria-pressed={s === props.value} onClick={() => props.onChange(s)}>
            {s}
          </button>
        ))}
        <input id={id} class="suggest-input" value={props.value} maxLength={4} onInput={(e) => props.onChange(e.currentTarget.value.trim())} />
      </div>
    </div>
  );
}

let uid = 0;
const useId = () => useRef(`f${++uid}`).current;

export function TextField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const Tag = props.multiline ? 'textarea' : 'input';
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <Tag
        id={id}
        value={props.value}
        placeholder={props.placeholder}
        rows={props.multiline ? 3 : undefined}
        onInput={(e) => props.onChange(typeset(e))}
      />
    </div>
  );
}

export function NumberField(props: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <input
        id={id}
        type="number"
        value={props.value}
        min={props.min}
        max={props.max}
        onInput={(e) => {
          const v = (e.currentTarget as HTMLInputElement).valueAsNumber;
          if (!Number.isNaN(v)) props.onChange(v);
        }}
      />
    </div>
  );
}

function SelectField(props: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <select id={id} value={props.value} onChange={(e) => props.onChange((e.currentTarget as HTMLSelectElement).value)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function BooleanField(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="field field--check">
      <input type="checkbox" checked={props.value} onChange={(e) => props.onChange((e.currentTarget as HTMLInputElement).checked)} />
      {props.label}
    </label>
  );
}

/** Keeps the editors' view of the pack data and step numbers current. */
function useEditorContext(): void {
  const p = useStore((st) => st.history.present);
  const numbers = useMemo(() => refNumbers(p), [p]);
  const campaign = useStore((st) => campaignIndexOf(st));
  setEditorContext({ data: p.data, numbers, packTitle: p.title, campaign });
}

/** One paragraph of rich text, with bold, italic, Mot-clé and Balise de test. */
export function RichTextField(props: { label?: string; value: RichText; onChange: (v: RichText) => void; placeholder?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const onChange = useRef(props.onChange);
  onChange.current = props.onChange;
  useEditorContext();
  const [form, setForm] = useState<null | 'test'>(null);
  const [stat, setStat] = useState('');
  const [nd, setNd] = useState(8);
  const [, setTick] = useState(0);

  useEffect(() => {
    const ed = createRichTextEditor(host.current!, props.value, (v) => onChange.current(v), props.placeholder);
    ed.on('selectionUpdate', () => setTick((t) => t + 1));
    ed.on('transaction', () => setTick((t) => t + 1));
    editor.current = ed;
    return () => ed.destroy();
  }, []);

  // Reload the value only after an outside change (undo, redo, open).
  const revision = useStore((s) => s.externalRevision);
  const syncedRevision = useRef(revision);
  useEffect(() => {
    if (editor.current && revision !== syncedRevision.current) {
      syncedRevision.current = revision;
      syncEditor(editor.current, props.value);
    }
  }, [revision, props.value]);

  const { data } = useStore((s) => s.history.present);
  const stats = testable(data);
  const chosen = stats.some((e) => baseId(e.id) === baseId(stat)) && findElement(data, stat) ? stat : (stats[0]?.id ?? '');
  const ed = editor.current;
  const keyword = () => {
    if (!ed) return;
    if (!ed.state.selection.empty && insertKeyword(ed)) return;
    startSuggestion(ed, '@');
  };

  return (
    <div class="field">
      {props.label && <span class="field-label">{props.label}</span>}
      <div class="rt">
        <div class="rt-tools" role="toolbar" aria-label="Mise en forme">
          <button type="button" title="Gras (Ctrl+B)" aria-pressed={ed?.isActive('bold') ?? false} onMouseDown={(e) => e.preventDefault()} onClick={() => ed?.chain().focus().toggleBold().run()}>
            <b>G</b>
          </button>
          <button type="button" title="Italique (Ctrl+I)" aria-pressed={ed?.isActive('italic') ?? false} onMouseDown={(e) => e.preventDefault()} onClick={() => ed?.chain().focus().toggleItalic().run()}>
            <i>I</i>
          </button>
          <button
            type="button"
            title="Transformer la sélection en mot-clé libre, ou choisir un élément des données (tape aussi « @ »)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={keyword}
          >
            Mot-clé
          </button>
          <button type="button" title="Insérer une balise de test" onMouseDown={(e) => e.preventDefault()} onClick={() => setForm(form === 'test' ? null : 'test')}>
            Test
          </button>
          <button
            type="button"
            title="Insérer un composant en ligne : test, badge, symbole, renvoi d'étape (tape aussi « / »)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => ed && startSuggestion(ed, '/')}
          >
            /
          </button>
        </div>
        {form === 'test' && (
          <form
            class="rt-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (ed && chosen && insertTest(ed, chosen, nd)) setForm(null);
            }}
          >
            <ElementSelect label="Élément du joueur" data={data} elements={stats} use="test" value={chosen} onChange={setStat} none={stats.length ? undefined : 'Aucun élément ne sert aux tests'} />
            <label>
              ND <input type="number" min={2} max={20} value={nd} onInput={(e) => setNd(e.currentTarget.valueAsNumber || 0)} />
            </label>
            <button type="submit" disabled={!chosen}>
              Insérer
            </button>
          </form>
        )}
        <div ref={host} />
      </div>
      {form === 'test' && !stats.length && <DeclareElement>La fiche du joueur n'a encore rien qui serve aux tests.</DeclareElement>}
    </div>
  );
}

/** Resolution of a raster image at the width of the text column where the selected block sits. */
function useResolution(path: string): { check: ResolutionCheck; widthMm: number; pixels: { width: number; height: number } } | undefined {
  const asset = useStore((s) => (path ? s.assets.get(path) : undefined));
  const selected = useStore((s) => s.selectedBlockId);
  const format = useStore((s) => packFormat(s.history.present));
  const p = useStore((s) => s.history.present);
  if (!asset?.pixels) return undefined;
  const loc = selected ? findBlock(p, selected) : undefined;
  const size = loc ? (TEMPLATES[loc.sheet.template] as Template).size : undefined;
  const widthMm = columnWidthMm(format, size);
  return { check: checkResolution(asset.pixels.width, widthMm), widthMm, pixels: asset.pixels };
}

const intFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

function ImageField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const assets = useStore((s) => s.assets);
  const resolution = useResolution(props.value);
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const importImage = async (f: File) => {
    const current = getState().assets;
    const path = assetPath(f.name, current);
    const asset = await makeAsset(f, f.name);
    setState({ assets: new Map(current).set(path, asset) });
    props.onChange(path);
    const loc = getState().selectedBlockId ? findBlock(getState().history.present, getState().selectedBlockId!) : undefined;
    const widthMm = columnWidthMm(packFormat(getState().history.present), loc && (TEMPLATES[loc.sheet.template] as Template).size);
    const check = asset.pixels && checkResolution(asset.pixels.width, widthMm);
    if (check && !check.ok) notify(`Image importée, mais trop petite pour l’impression : ${Math.round(check.dpi)} ppp (${PRINT.minDpi} au moins).`, 'error');
    else notify(`Image importée : ${path}`);
  };
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <select id={id} value={props.value} onChange={(e) => props.onChange((e.currentTarget as HTMLSelectElement).value)}>
        <option value="">Aucune</option>
        {[...assets.keys()].sort().map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
        {props.value && !assets.has(props.value) && <option value={props.value}>{props.value} (introuvable)</option>}
      </select>
      {resolution && (
        <p class={resolution.check.ok ? 'muted small' : 'warning small'} role={resolution.check.ok ? undefined : 'alert'}>
          {resolution.pixels.width} × {resolution.pixels.height} px, imprimée sur {intFormat.format(resolution.widthMm)} mm de large :{' '}
          {intFormat.format(resolution.check.dpi)} ppp.
          {resolution.check.ok
            ? ' Résolution suffisante pour l’impression.'
            : ` Trop petite pour l’impression (${PRINT.minDpi} ppp au moins) : il faudrait ${resolution.check.neededPx} px de large.`}
        </p>
      )}
      {props.value.endsWith('.svg') && <p class="muted small">Image vectorielle : nette à toutes les tailles.</p>}
      <button type="button" class="small" onClick={() => file.current?.click()}>
        Importer une image…
      </button>
      <input
        ref={file}
        type="file"
        accept={ACCEPTED_IMAGES}
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          if (f) void importImage(f);
          e.currentTarget.value = '';
        }}
      />
    </div>
  );
}

function OptNumberField(props: { label: string; value: number | null; onChange: (v: number | null) => void; min?: number; max?: number }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{props.label}</label>
      <input
        id={id}
        type="number"
        value={props.value ?? ''}
        min={props.min}
        max={props.max}
        onInput={(e) => {
          const el = e.currentTarget as HTMLInputElement;
          if (el.value === '') props.onChange(null);
          else if (!Number.isNaN(el.valueAsNumber)) props.onChange(el.valueAsNumber);
        }}
      />
    </div>
  );
}

const refKey = (r: DataRef | null | undefined) => (r ? `${r.kind}:${r.id}` : '');

function dataOptions(p: Pack, source: DataSource, campaign?: CampaignIndex): { value: string; label: string; group?: string }[] {
  switch (source) {
    case 'environments':
      return p.data.environments.map((e) => ({ value: e.id, label: [e.icon, e.name].filter(Boolean).join(' ') }));
    case 'tracks':
      return [
        ...p.data.tracks.map((t) => ({ value: t.id, label: `${t.name} (${t.boxes} cases)`, group: 'Pack' })),
        ...sheetElements(p.data).filter((e) => e.kind === 'boxes').map((e) => ({ value: e.id, label: e.aim ? e.name : `${e.name} (${e.boxes} cases)`, group: 'Fiche du joueur' })),
      ];
    case 'playerValues':
      return p.data.player.filter((e) => e.kind === 'value').map((e) => ({ value: e.id, label: e.name }));
    case 'playerCounts':
      return p.data.player.filter((e) => e.kind === 'value' || e.kind === 'gauge').map((e) => ({ value: e.id, label: e.name }));
    case 'playerSlots':
      return p.data.player.filter((e) => e.kind === 'slot').map((e) => ({ value: e.id, label: e.name }));
    case 'playerGroups':
      return p.data.player.filter((e) => e.kind === 'group').map((e) => ({ value: e.id, label: e.name }));
    case 'resources':
      return [
        ...p.data.resources.map((r) => ({ value: r.id, label: r.name, group: 'Pack' })),
        ...playerResources(p.data).map((r) => ({ value: r.id, label: r.name, group: 'Fiche du joueur' })),
        // Shared by the hub this pack starts from: same name, same value.
        ...sharedResources(campaign, p).map((x) => ({ value: crossKey(x.pack.id, x.resource.id), label: `${x.resource.name} (partagée)`, group: x.pack.shortTitle })),
      ];
    case 'defeats':
      return p.data.defeats.map((d) => ({ value: d.id, label: `${d.symbol} ${d.title}` }));
    case 'echoes':
      return p.data.echoes.map((e) => ({ value: e.id, label: e.subject }));
    case 'events':
      return p.data.events.map((e) => ({ value: e.id, label: `${e.code ? `${e.code} · ` : ''}${e.name} (jour ${e.day})` }));
    case 'packs':
      // Packs of the open campaign; an expedition already chosen stays listed under its stored title.
      return [
        ...[...(campaign?.packs.values() ?? [])].filter((o) => o.id !== p.id).map((o) => ({ value: o.id, label: o.title })),
        ...p.data.expeditions.filter((e) => e.pack && !campaign?.packs.has(e.pack)).map((e) => ({ value: e.pack, label: `${e.title || '?'} (pack absent)` })),
      ];
    case 'checkTarget':
      return [
        ...refTargets(p.data).map((t) => ({ value: refKey(t.ref), label: t.name, group: t.detail.split(' · ')[0] })),
        ...sheetElements(p.data).filter((e) => e.kind === 'check').map((e) => ({ value: refKey({ kind: 'element', id: e.id }), label: e.name, group: 'Fiche du joueur' })),
      ];
    case 'locations':
      return [...p.data.locations].sort((a, b) => a.number - b.number).map((l) => ({ value: l.id, label: `Lieu ${l.number} · ${l.name}` }));
    case 'expeditions':
      return p.data.expeditions.map((e, i) => ({ value: e.id, label: `Expédition ${i + 1} · ${e.title || 'sans pack'}` }));
    case 'faces':
      return faceTargets(p, campaign);
    case 'tierValues':
      return [
        ...p.data.tracks.map((t) => ({ value: t.id, label: t.name, group: 'Piste' })),
        ...p.data.resources.map((r) => ({ value: r.id, label: r.name, group: 'Ressource' })),
      ];
    case 'hubLocations': {
      const hub = p.links.hub ? campaign?.packs.get(p.links.hub.pack) : undefined;
      return [...(hub?.data.locations ?? [])]
        .sort((a, b) => a.number - b.number)
        .map((l) => ({ value: crossKey(hub!.id, l.id), label: `Lieu ${l.number} · ${l.name}`, group: hub!.shortTitle.trim() || hub!.title }));
    }
    case 'enemies':
      return p.data.enemies.map((e) => ({ value: e.id, label: `${e.name} (${e.hp} PV)` }));
  }
}

/** Several elements of the pack data, ticked: none ticked means all. */
function DataListField(props: { field: Extract<Field, { kind: 'datalist' }>; value: string[]; onChange: (v: string[]) => void }) {
  const p = useStore((st) => st.history.present);
  const campaign = useStore((st) => campaignIndexOf(st));
  const { field, value } = props;
  const options = dataOptions(p, field.source, campaign);
  return (
    <fieldset class="field list-field">
      <legend>{field.label}</legend>
      {options.map((o) => (
        <label class="check-field" key={o.value}>
          <input
            type="checkbox"
            checked={value.includes(o.value)}
            onChange={(e) => props.onChange(e.currentTarget.checked ? [...value, o.value] : value.filter((v) => v !== o.value))}
          />
          {o.label}
        </label>
      ))}
      <p class="muted small">{options.length ? field.all : 'Rien de déclaré : ajoute-le dans « Données du pack ».'}</p>
    </fieldset>
  );
}

/** Choice of an element declared in the pack data. */
function DataField(props: { field: Extract<Field, { kind: 'data' }>; value: unknown; onChange: (v: unknown) => void }) {
  const p = useStore((st) => st.history.present);
  const campaign = useStore((st) => campaignIndexOf(st));
  const id = useId();
  const { field } = props;
  const options = dataOptions(p, field.source, campaign);
  const isRef = field.source === 'checkTarget';
  const current = isRef ? refKey(props.value as DataRef | null) : String(props.value ?? '');
  const missing = current && !options.some((o) => o.value === current);
  return (
    <div class="field">
      <label for={id}>{field.label}</label>
      <select
        id={id}
        value={current}
        onChange={(e) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          if (!isRef) props.onChange(v);
          else if (!v) props.onChange(null);
          else {
            const [kind, ...rest] = v.split(':');
            props.onChange({ kind, id: rest.join(':') });
          }
        }}
      >
        <option value="">{field.none}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.group ? `${o.group} · ${o.label}` : o.label}
          </option>
        ))}
        {missing && <option value={current}>{parseCrossKey(current) ? "Élément d'un pack absent" : 'Élément supprimé'}</option>}
      </select>
      {options.length === 0 &&
        (field.source.startsWith('player') ? (
          <DeclareElement>Rien de tel sur la fiche du joueur.</DeclareElement>
        ) : (
          <p class="muted small">Rien de déclaré : ajoute-le dans « Données du pack ».</p>
        ))}
    </div>
  );
}

function TextListField(props: { field: Extract<Field, { kind: 'textlist' }>; value: string[]; onChange: OnChange<string[]> }) {
  const { field, value } = props;
  const [rev, bump] = useListKeys();
  return (
    <fieldset class="field list-field">
      <legend>{field.label}</legend>
      {value.map((item, i) => (
        <div class="list-item list-item--inline" key={`${rev}:${i}`}>
          <input
            aria-label={`${field.itemLabel} ${i + 1}`}
            value={item}
            onInput={(e) => {
              const v = typeset(e);
              props.onChange(value.map((it, j) => (j === i ? v : it)), `${field.key}[${i}]`);
            }}
          />
          <ItemActions
            index={i}
            count={value.length}
            label={field.itemLabel}
            onMove={(to) => {
              bump();
              props.onChange(move(value, i, to), field.key);
            }}
            onRemove={() => {
              bump();
              props.onChange(value.filter((_, j) => j !== i), field.key);
            }}
          />
        </div>
      ))}
      <button type="button" class="small" onClick={() => props.onChange([...value, ''], field.key)}>
        Ajouter : {field.itemLabel.toLowerCase()}
      </button>
    </fieldset>
  );
}

/** Fields shown for these values (a field may depend on another one). */
export function visibleFields(fields: Field[], values: Record<string, unknown>): Field[] {
  return fields.filter((f) => !f.when || f.when(values));
}

function move<T>(items: T[], from: number, to: number): T[] {
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function ItemActions(props: { index: number; count: number; onMove: (to: number) => void; onRemove: () => void; label: string }) {
  const { index, count } = props;
  return (
    <span class="item-actions">
      <button type="button" class="icon" title={`Monter ${props.label.toLowerCase()}`} disabled={index === 0} onClick={() => props.onMove(index - 1)}>
        ↑
      </button>
      <button type="button" class="icon" title={`Descendre ${props.label.toLowerCase()}`} disabled={index === count - 1} onClick={() => props.onMove(index + 1)}>
        ↓
      </button>
      <button type="button" class="icon" title={`Supprimer ${props.label.toLowerCase()}`} onClick={props.onRemove}>
        ×
      </button>
    </span>
  );
}

/** Key of list items: changes when items are moved or removed, so their fields reload. */
function useListKeys(): [number, () => void] {
  const [rev, setRev] = useState(0);
  return [rev, () => setRev((r) => r + 1)];
}

/** Name shown in the head of a list item (data items have one). */
function itemName(item: Record<string, unknown>): string {
  const name = item.name ?? item.subject ?? item.title;
  return typeof name === 'string' ? name : '';
}

export function ListField(props: { field: Extract<Field, { kind: 'list' }>; value: Record<string, unknown>[]; onChange: OnChange<Record<string, unknown>[]> }) {
  const { field, value } = props;
  const [rev, bump] = useListKeys();
  return (
    <fieldset class="field list-field">
      <legend>{field.label}</legend>
      {value.map((item, i) => (
        <div class="list-item" key={`${rev}:${i}`}>
          <div class="list-item-head">
            <span>
              {field.itemLabel} {i + 1}
              {itemName(item) && <b> · {itemName(item)}</b>}
            </span>
            <ItemActions
              index={i}
              count={value.length}
              label={field.itemLabel}
              onMove={(to) => {
                bump();
                props.onChange(move(value, i, to), field.key);
              }}
              onRemove={() => {
                bump();
                props.onChange(value.filter((_, j) => j !== i), field.key);
              }}
            />
          </div>
          {visibleFields(field.fields, item).map((sub) => (
            <FieldEditor
              key={sub.key}
              field={sub}
              value={item[sub.key]}
              onChange={(v) => props.onChange(value.map((it, j) => (j === i ? { ...it, [sub.key]: v } : it)), `${field.key}[${i}].${sub.key}`)}
            />
          ))}
        </div>
      ))}
      <button type="button" class="small" onClick={() => props.onChange([...value, field.newItem() as Record<string, unknown>], field.key)}>
        Ajouter : {field.itemLabel.toLowerCase()}
      </button>
    </fieldset>
  );
}

function RichListField(props: { field: Extract<Field, { kind: 'richlist' }>; value: RichText[]; onChange: OnChange<RichText[]> }) {
  const { field, value } = props;
  const [rev, bump] = useListKeys();
  return (
    <fieldset class="field list-field">
      <legend>{field.label}</legend>
      {value.map((item, i) => (
        <div class="list-item" key={`${rev}:${i}`}>
          <div class="list-item-head">
            <span>
              {field.itemLabel} {i + 1}
            </span>
            <ItemActions
              index={i}
              count={value.length}
              label={field.itemLabel}
              onMove={(to) => {
                bump();
                props.onChange(move(value, i, to), field.key);
              }}
              onRemove={() => {
                bump();
                props.onChange(value.filter((_, j) => j !== i), field.key);
              }}
            />
          </div>
          <RichTextField value={item} onChange={(v) => props.onChange(value.map((it, j) => (j === i ? v : it)), `${field.key}[${i}]`)} />
        </div>
      ))}
      <button type="button" class="small" onClick={() => props.onChange([...value, []], field.key)}>
        Ajouter : {field.itemLabel.toLowerCase()}
      </button>
    </fieldset>
  );
}

/** Plain text whose « §N » and « jour N » become renvois: shown with the current numbers. */
export function RefTextField(props: { field: { label: string; multiline?: boolean; placeholder?: string }; value: string; onChange: (v: string) => void }) {
  const p = useStore((s) => s.history.present);
  const numbers = useMemo(() => refNumbers(p), [p]);
  const { field } = props;
  return (
    <TextField
      label={field.label}
      value={showRefs(props.value, numbers)}
      onChange={(v) => props.onChange(linkText(v, refIndex(pack())))}
      multiline={field.multiline}
      placeholder={field.placeholder}
    />
  );
}

/** Editor for one declared field. */
export function FieldEditor({ field, value, onChange }: { field: Field; value: unknown; onChange: OnChange<unknown> }) {
  const set = (v: unknown) => onChange(v, field.key);
  switch (field.kind) {
    case 'text':
      if (field.refs) return <RefTextField field={field} value={String(value ?? '')} onChange={set} />;
      if (field.suggestions) return <SuggestField label={field.label} value={String(value ?? '')} suggestions={field.suggestions} onChange={set} />;
      return <TextField label={field.label} value={String(value ?? '')} onChange={set} multiline={field.multiline} placeholder={field.placeholder} />;
    case 'number':
      return <NumberField label={field.label} value={Number(value ?? 0)} onChange={set} min={field.min} max={field.max} />;
    case 'select':
      return <SelectField label={field.label} value={String(value ?? '')} options={field.options} onChange={set} />;
    case 'boolean':
      return <BooleanField label={field.label} value={Boolean(value)} onChange={set} />;
    case 'richtext':
      return <RichTextField label={field.label} value={(value as RichText) ?? []} onChange={set} placeholder={field.placeholder} />;
    case 'image':
      return <ImageField label={field.label} value={String(value ?? '')} onChange={set} />;
    case 'optnumber':
      return <OptNumberField label={field.label} value={(value as number | null) ?? null} onChange={set} min={field.min} max={field.max} />;
    case 'data':
      return <DataField field={field} value={value} onChange={set} />;
    case 'datalist':
      return <DataListField field={field} value={(value as string[]) ?? []} onChange={set} />;
    case 'textlist':
      return <TextListField field={field} value={(value as string[]) ?? []} onChange={onChange as OnChange<string[]>} />;
    case 'list':
      return <ListField field={field} value={(value as Record<string, unknown>[]) ?? []} onChange={onChange as OnChange<Record<string, unknown>[]>} />;
    case 'richlist':
      return <RichListField field={field} value={(value as RichText[]) ?? []} onChange={onChange as OnChange<RichText[]>} />;
  }
}
