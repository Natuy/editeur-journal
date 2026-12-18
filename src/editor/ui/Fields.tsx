/**
 * Form fields of the parameter panel, generated from the fields each
 * component declares in the catalogue.
 */
import type { Editor } from '@tiptap/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Field } from '../../model/catalog';
import type { RichText } from '../../model/types';
import { ACCEPTED_IMAGES, assetPath, makeAsset } from '../assets';
import { createRichTextEditor, insertKeyword, insertTest, syncEditor } from '../richtext-editor';
import { getState, setState, useStore } from '../store';
import { notify } from '../actions';

/** Change callback: the new value, and a key naming the edited field (to merge typing in the undo history). */
type OnChange<T> = (value: T, fieldKey: string) => void;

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
        onInput={(e) => props.onChange((e.currentTarget as HTMLInputElement).value)}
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

const STATS = ['Force', 'Agilité', 'Esprit'];

/** One paragraph of rich text, with bold, italic, Mot-clé and Balise de test. */
export function RichTextField(props: { label?: string; value: RichText; onChange: (v: RichText) => void; placeholder?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const onChange = useRef(props.onChange);
  onChange.current = props.onChange;
  const [form, setForm] = useState<null | 'keyword' | 'test'>(null);
  const [keywordLabel, setKeywordLabel] = useState('');
  const [stat, setStat] = useState(STATS[0]);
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

  const ed = editor.current;
  const keywordFromSelection = () => {
    if (!ed) return;
    if (!ed.state.selection.empty && insertKeyword(ed)) return;
    setForm(form === 'keyword' ? null : 'keyword');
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
          <button type="button" title="Transformer la sélection en mot-clé, ou insérer un mot-clé" onMouseDown={(e) => e.preventDefault()} onClick={keywordFromSelection}>
            Mot-clé
          </button>
          <button type="button" title="Insérer une balise de test" onMouseDown={(e) => e.preventDefault()} onClick={() => setForm(form === 'test' ? null : 'test')}>
            Test
          </button>
        </div>
        {form === 'keyword' && (
          <form
            class="rt-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (ed && insertKeyword(ed, keywordLabel)) {
                setForm(null);
                setKeywordLabel('');
              }
            }}
          >
            <input aria-label="Mot-clé" placeholder="Ami d'Aubin" value={keywordLabel} onInput={(e) => setKeywordLabel(e.currentTarget.value)} autoFocus />
            <button type="submit">Insérer</button>
          </form>
        )}
        {form === 'test' && (
          <form
            class="rt-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (ed && insertTest(ed, stat, nd)) setForm(null);
            }}
          >
            <select aria-label="Caractéristique" value={stat} onChange={(e) => setStat(e.currentTarget.value)}>
              {STATS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <label>
              ND <input type="number" min={2} max={20} value={nd} onInput={(e) => setNd(e.currentTarget.valueAsNumber || 0)} />
            </label>
            <button type="submit">Insérer</button>
          </form>
        )}
        <div ref={host} />
      </div>
    </div>
  );
}

function ImageField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const assets = useStore((s) => s.assets);
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const importImage = async (f: File) => {
    const current = getState().assets;
    const path = assetPath(f.name, current);
    const asset = await makeAsset(f, f.name);
    setState({ assets: new Map(current).set(path, asset) });
    props.onChange(path);
    notify(`Image importée : ${path}`);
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

function ListField(props: { field: Extract<Field, { kind: 'list' }>; value: Record<string, unknown>[]; onChange: OnChange<Record<string, unknown>[]> }) {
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
          {field.fields.map((sub) => (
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

/** Editor for one declared field. */
export function FieldEditor({ field, value, onChange }: { field: Field; value: unknown; onChange: OnChange<unknown> }) {
  const set = (v: unknown) => onChange(v, field.key);
  switch (field.kind) {
    case 'text':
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
    case 'list':
      return <ListField field={field} value={(value as Record<string, unknown>[]) ?? []} onChange={onChange as OnChange<Record<string, unknown>[]>} />;
    case 'richlist':
      return <RichListField field={field} value={(value as RichText[]) ?? []} onChange={onChange as OnChange<RichText[]>} />;
  }
}
