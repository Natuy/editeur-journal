import { useRef } from 'preact/hooks';
import { FORMATS, type FormatId } from '../../config/formats';
import { pdfExporter } from '../../export/pdf';
import * as actions from '../actions';
import * as fileActions from '../fileActions';
import { canUseFolders } from '../files';
import { getState, pack, useStore } from '../store';

/** Imports the chosen files, then clears the input so the same files can be chosen again. */
function importAndReset(input: HTMLInputElement): void {
  void fileActions.importFiles(input.files).then(() => {
    input.value = '';
  });
}

export function Toolbar() {
  const formatId = useStore((s) => s.formatId);
  const zoom = useStore((s) => s.zoom);
  const canUndo = useStore((s) => s.history.past.length > 0);
  const canRedo = useStore((s) => s.history.future.length > 0);
  const dirty = useStore((s) => s.dirty);
  const folder = useStore((s) => s.folder);
  const title = useStore((s) => s.history.present.title);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const folders = canUseFolders();

  return (
    <header class="toolbar">
      <h1>
        {title || 'Sans titre'}
        <small>
          {folder ? `Dossier « ${folder.name} »` : 'Pas encore enregistré dans un dossier'} ·{' '}
          {dirty ? 'modifications non enregistrées' : 'enregistré'} · sauvegarde automatique dans le navigateur
        </small>
      </h1>
      <div class="toolbar-group" role="group" aria-label="Fichier">
        <button type="button" onClick={fileActions.newPack}>
          Nouveau
        </button>
        {folders && (
          <button type="button" onClick={() => void fileActions.openFolder()}>
            Ouvrir…
          </button>
        )}
        <button type="button" onClick={() => void fileActions.save()} title={folders ? 'Enregistrer dans le dossier du pack (Ctrl+S)' : 'Télécharger le pack (Ctrl+S)'}>
          Enregistrer
        </button>
        {folders && (
          <button type="button" onClick={() => void fileActions.save(true)}>
            Enregistrer sous…
          </button>
        )}
        <button type="button" onClick={() => folderInput.current?.click()} title="Importer un dossier de pack (pack.json et images)">
          Importer un dossier…
        </button>
        <button type="button" onClick={() => fileInput.current?.click()} title="Importer un pack.json">
          Importer un fichier…
        </button>
        <button type="button" onClick={() => void fileActions.exportFile()} title="Télécharger un pack.json autonome, images comprises">
          Exporter
        </button>
        <button type="button" onClick={() => void fileActions.openExample()}>
          Exemple : Creuxval
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => importAndReset(e.currentTarget)} />
        <input
          ref={folderInput}
          type="file"
          hidden
          // @ts-expect-error non-standard attribute, supported by every current browser
          webkitdirectory=""
          onChange={(e) => importAndReset(e.currentTarget)}
        />
      </div>
      <div class="toolbar-group" role="group" aria-label="Historique">
        <button type="button" disabled={!canUndo} onClick={actions.undo} title="Annuler (Ctrl+Z)">
          Annuler
        </button>
        <button type="button" disabled={!canRedo} onClick={actions.redo} title="Rétablir (Ctrl+Maj+Z)">
          Rétablir
        </button>
      </div>
      <div class="toolbar-group">
        <label>
          Format{' '}
          <select value={formatId} onChange={(e) => actions.setFormat(e.currentTarget.value as FormatId)}>
            {Object.values(FORMATS).map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Zoom{' '}
          <select value={String(zoom)} onChange={(e) => actions.setZoom(Number(e.currentTarget.value))}>
            <option value="0.5">50 %</option>
            <option value="0.75">75 %</option>
            <option value="1">100 %</option>
          </select>
        </label>
        <button type="button" class="primary" onClick={() => void pdfExporter.exportPdf(pack(), FORMATS[getState().formatId])}>
          {pdfExporter.label}
        </button>
      </div>
    </header>
  );
}
