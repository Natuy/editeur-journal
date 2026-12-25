/**
 * « Ajouter une feuille »: the button of the tree, and the dialog where the
 * author picks a sheet by its look. Each choice shows all its pages, those of
 * an open spread side by side; the selected one shows them larger.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { faceDirectory } from '../../model/hub';
import { refNumbers } from '../../model/refs';
import { sheetChoices, type SheetChoice } from '../../model/sheetChoices';
import type { Pack, Sheet } from '../../model/types';
import { packSheetOf, RenderContext } from '../../render/context';
import { Face } from '../../render/Face';
import * as actions from '../actions';
import { useCompact } from '../compact';
import { campaignIndexOf, setState, useStore } from '../store';

/** The pages of a sheet as it would be in the pack, reduced, by view (a face, or faces 2–3 open); `inert`: a picture, nothing in it can be reached. */
function Preview({ pack, sheet, zoom, names }: { pack: Pack; sheet: Sheet; zoom: number; names?: boolean }) {
  const assets = useStore((s) => s.assets);
  const campaign = useStore((s) => campaignIndexOf(s));
  const context = useMemo(
    () => ({
      numbers: refNumbers(pack),
      data: pack.data,
      nightRows: pack.nightRows,
      pack: packSheetOf(pack, campaign),
      resolveAsset: (path: string) => assets.get(path),
      campaign,
      faces: faceDirectory(pack, campaign),
    }),
    [pack, campaign, assets],
  );
  return (
    <RenderContext.Provider value={context}>
      <div class="sheet-preview" style={{ '--zoom': String(zoom) }}>
        {actions.viewFaces(sheet.template).map((faces, view) => (
          <figure key={view}>
            <div class="sheet-preview-pages" inert aria-hidden="true">
              {faces.map((i, at) => (
                <div class="face-frame" key={i}>
                  <Face sheet={sheet} faceIndex={i} side={faces.length > 1 ? (at === 0 ? 'left' : 'right') : undefined} />
                </div>
              ))}
            </div>
            {names && <figcaption>{actions.viewLabel(sheet.template, view)}</figcaption>}
          </figure>
        ))}
      </div>
    </RenderContext.Provider>
  );
}

function AddSheetDialog({ close }: { close: () => void }) {
  const pack = useStore((s) => s.history.present);
  const compact = useCompact();
  const ref = useRef<HTMLDialogElement>(null);
  const choices = useMemo(() => sheetChoices(pack), [pack.type, pack.links]);
  const results = useMemo(() => new Map(choices.map((c) => [c.id, c.add(pack)])), [choices, pack]);
  const [id, setId] = useState(choices[0].id);
  const chosen = choices.find((c) => c.id === id)!;
  const base = chosen.variantOf ?? chosen.id;
  const family = choices.filter((c) => c.id === base || c.variantOf === base);
  const groups = [...new Set(choices.map((c) => c.group))];

  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLInputElement>('input:checked')?.focus();
    return () => el.close();
  }, []);

  const add = (choice: SheetChoice) => {
    close();
    actions.addChosenSheet(choice);
  };
  const { pack: next, sheet } = results.get(id)!;
  return (
    <dialog
      ref={ref}
      class="add-sheet"
      aria-labelledby="add-sheet-title"
      // The shortcuts of the selected component must not reach the page behind.
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(chosen);
        }}
      >
        <h2 id="add-sheet-title">Ajouter une feuille</h2>
        <div class="add-sheet-body">
          <div class="add-sheet-list">
            {groups.map((group) => (
              <fieldset key={group}>
                <legend>{group}</legend>
                <div class="add-sheet-cards">
                  {choices
                    .filter((c) => c.group === group && !c.variantOf)
                    .map((c) => (
                      <label key={c.id} class={`add-sheet-card add-sheet-card--${c.template}${c.id === base ? ' current' : ''}`} onDblClick={() => add(c.id === base ? chosen : c)}>
                        <input type="radio" name="sheet-choice" checked={c.id === base} onChange={() => setId(c.id)} />
                        <Preview pack={results.get(c.id)!.pack} sheet={results.get(c.id)!.sheet} zoom={compact ? 0.07 : 0.1} />
                        <span>{c.label}</span>
                      </label>
                    ))}
                </div>
              </fieldset>
            ))}
          </div>
          <section class="add-sheet-detail" aria-label="Aperçu">
            <h3>{family[0].label}</h3>
            <p aria-live="polite">{chosen.description}</p>
            {family.length > 1 && (
              <div class="add-sheet-variants" role="group" aria-label="Variantes">
                {family.map((c) => (
                  <button key={c.id} type="button" aria-pressed={c.id === id} onClick={() => setId(c.id)}>
                    {c.variantOf ? c.label : 'De base'}
                  </button>
                ))}
              </div>
            )}
            <Preview key={id} pack={next} sheet={sheet} zoom={(sheet.faces.length > 2 ? 0.28 : 0.42) * (compact ? 0.6 : 1)} names />
          </section>
        </div>
        <div class="add-sheet-buttons">
          <button type="button" onClick={close}>
            Annuler
          </button>
          <button type="submit" class="main">
            Ajouter cette feuille
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** Outside the tree, whose styles are not the dialog's. */
export function AddSheetDialogs() {
  const open = useStore((s) => s.addingSheet);
  return open ? <AddSheetDialog close={() => setState({ addingSheet: false })} /> : null;
}

export function AddSheetButton() {
  return (
    <div class="tree-add">
      <button type="button" class="small" aria-haspopup="dialog" onClick={() => setState({ addingSheet: true })}>
        + Ajouter une feuille…
      </button>
    </div>
  );
}
