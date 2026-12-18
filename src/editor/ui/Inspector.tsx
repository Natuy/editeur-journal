/** Parameter panel: the selected component, or the sheet, or the pack. */
import { CATALOG } from '../../model/catalog';
import { findBlock, formatDays, parseDays, stepNumbers, technicalSheet } from '../../model/pack';
import { toPlain } from '../../model/richtext';
import type { Block, Pack, Sheet } from '../../model/types';
import { TEMPLATES } from '../../config/formats';
import * as actions from '../actions';
import { useStore } from '../store';
import { FieldEditor, NumberField, TextField } from './Fields';
import { useState } from 'preact/hooks';

/** Short description of a block, for lists and the tree. */
export function blockSummary(block: Block, numbers: Map<string, number>): string {
  const p = block.params as Record<string, unknown>;
  switch (block.type) {
    case 'step':
      return `§${numbers.get(block.id) ?? '?'} ${block.params.title}`;
    case 'dayHeader':
      return `Jour ${block.params.day}`;
    case 'paragraph':
    case 'lede':
    case 'turnHint':
      return toPlain(block.params.text).slice(0, 40);
    default:
      return typeof p.title === 'string' ? p.title : typeof p.text === 'string' ? p.text : '';
  }
}

function BlockPanel({ block, pack }: { block: Block; pack: Pack }) {
  const def = CATALOG[block.type];
  const loc = findBlock(pack, block.id)!;
  const numbers = stepNumbers(pack);
  return (
    <section class="panel" aria-label={`Paramètres : ${def.label}`}>
      <header class="panel-head">
        <h2>{def.label}</h2>
        <div class="panel-actions">
          <button type="button" class="icon" title="Monter" disabled={loc.index === 0} onClick={() => actions.moveSelected(-1)}>
            ↑
          </button>
          <button type="button" class="icon" title="Descendre" disabled={loc.index === loc.list.length - 1} onClick={() => actions.moveSelected(1)}>
            ↓
          </button>
          <button type="button" class="small" onClick={actions.duplicateSelected}>
            Dupliquer
          </button>
          <button type="button" class="small danger" onClick={actions.removeSelected}>
            Supprimer
          </button>
        </div>
        {loc.parent && (
          <button type="button" class="link" onClick={() => actions.selectBlock(loc.parent!.id)}>
            ← Dans : {CATALOG[loc.parent.type].label} {blockSummary(loc.parent, numbers)}
          </button>
        )}
      </header>
      <div key={block.id}>
        {def.fields.map((field) => (
          <FieldEditor
            key={field.key}
            field={field}
            value={(block.params as Record<string, unknown>)[field.key]}
            onChange={(value, fieldKey) => actions.updateBlock(block.id, { [field.key]: value }, fieldKey)}
          />
        ))}
      </div>
      {def.accepts && (
        <div class="children">
          <h3>Contenu</h3>
          {block.children?.length ? (
            <ol>
              {block.children.map((c) => (
                <li key={c.id}>
                  <button type="button" class="link" onClick={() => actions.selectBlock(c.id)}>
                    {CATALOG[c.type].label}
                    {blockSummary(c, numbers) && <small> · {blockSummary(c, numbers)}</small>}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p class="muted">Vide : ajoute du contenu avec la palette (« Dans ce composant »).</p>
          )}
        </div>
      )}
    </section>
  );
}

function SheetPanel({ sheet, pack }: { sheet: Sheet; pack: Pack }) {
  const [days, setDays] = useState(sheet.days.join(', '));
  const index = pack.sheets.indexOf(sheet);
  return (
    <section class="panel" aria-label="Paramètres de la feuille" key={sheet.id}>
      <header class="panel-head">
        <h2>
          {formatDays(sheet.days)} · {TEMPLATES[sheet.template].label.toLowerCase()}
        </h2>
        <div class="panel-actions">
          <button type="button" class="icon" title="Monter la feuille" disabled={index === 0} onClick={() => actions.moveSheet(sheet.id, index - 1)}>
            ↑
          </button>
          <button type="button" class="icon" title="Descendre la feuille" disabled={index === pack.sheets.length - 1} onClick={() => actions.moveSheet(sheet.id, index + 1)}>
            ↓
          </button>
          <button
            type="button"
            class="small danger"
            onClick={() => {
              if (confirm('Supprimer cette feuille et tout son contenu ?')) actions.removeSheet(sheet.id);
            }}
          >
            Supprimer la feuille
          </button>
        </div>
      </header>
      <TextField
        label="Jours couverts (ex. 1, ou 2-4)"
        value={days}
        onChange={(v) => {
          setDays(v);
          actions.setSheetDays(sheet.id, parseDays(v));
        }}
      />
      <p class="muted">Sélectionne un composant sur la face pour le paramétrer, ou ajoute-en un avec la palette.</p>
    </section>
  );
}

function PackPanel({ pack }: { pack: Pack }) {
  const tech = technicalSheet(pack);
  return (
    <section class="panel" aria-label="Fiche du pack">
      <header class="panel-head">
        <h2>Fiche du pack</h2>
      </header>
      <NumberField label="Numéro" value={pack.number} min={1} onChange={(v) => actions.updatePack({ number: v }, 'number')} />
      <TextField label="Titre" value={pack.title} onChange={(v) => actions.updatePack({ title: v }, 'title')} />
      <TextField label="Synopsis" multiline value={pack.synopsis} onChange={(v) => actions.updatePack({ synopsis: v }, 'synopsis')} />
      <TextField label="Règle nouvelle" value={pack.newRule} onChange={(v) => actions.updatePack({ newRule: v }, 'newRule')} />
      <NumberField
        label="Numéro de la première étape"
        value={pack.firstStepNumber}
        min={0}
        onChange={(v) => actions.updatePack({ firstStepNumber: v }, 'firstStepNumber')}
      />
      <p class="tech">
        Fiche technique : {tech.days} jour{tech.days > 1 ? 's' : ''} · {tech.sheets} feuille{tech.sheets > 1 ? 's' : ''}
        {pack.newRule ? ` · nouvelle règle : ${pack.newRule}` : ''}
      </p>
    </section>
  );
}

export function Inspector() {
  const pack = useStore((s) => s.history.present);
  const selectedId = useStore((s) => s.selectedBlockId);
  const sheetId = useStore((s) => s.inspectSheetId);
  const block = selectedId ? findBlock(pack, selectedId)?.block : undefined;
  if (block) return <BlockPanel block={block} pack={pack} />;
  const sheet = pack.sheets.find((s) => s.id === sheetId);
  if (sheet) return <SheetPanel sheet={sheet} pack={pack} />;
  return <PackPanel pack={pack} />;
}
