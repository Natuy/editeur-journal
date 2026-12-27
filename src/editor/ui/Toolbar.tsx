import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { pdfExporter } from '../../export/pdf';
import { webExporter } from '../../export/web';
import { campaignErrors, ChecksButton, currentIssues } from './Pages';
import { getGame, knownGames } from '../../model/game';
import { packFormat, PACK_TYPE_LABELS } from '../../model/pack';
import type { PackType } from '../../model/types';
import * as actions from '../actions';
import * as fileActions from '../fileActions';
import { canUseFolders } from '../files';
import { readSettings } from '../github';
import * as online from '../online';
import { anyDirty, pack, useStore } from '../store';

/** Imports the chosen files, then clears the input so the same files can be chosen again. */
function importAndReset(input: HTMLInputElement): void {
  void fileActions.importFiles(input.files).then(() => {
    input.value = '';
  });
}

/** A toolbar button opening a list of actions; closes on choice, outside click or Escape. */
function Menu({ label, children }: { label: string; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return (
    <div class="menu" ref={root}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label} ▾
      </button>
      {open && (
        <div class="menu-list" role="menu" onClick={(e) => (e.target as HTMLElement).closest('button') && setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

function Item({ onClick, title, children }: { onClick: () => void; title?: string; children: ComponentChildren }) {
  return (
    <button type="button" role="menuitem" title={title} onClick={onClick}>
      {children}
    </button>
  );
}

const NEW_UNIVERSE = 'new';

/** A new pack: the universe it belongs to (the current one unless another is chosen, or named here), then its type. */
function NewPackItems() {
  const [chosen, setChosen] = useState(getGame().universe.id);
  const [name, setName] = useState('');
  const [blank, setBlank] = useState(false);
  const create = (type: PackType) => (chosen === NEW_UNIVERSE ? fileActions.newPack(type, undefined, name.trim() || 'Nouvel univers', blank) : fileActions.newPack(type, chosen));
  return (
    <>
      <p class="menu-heading" role="presentation">Nouveau pack</p>
      <div class="menu-field" role="presentation">
        <label for="new-pack-universe">Univers</label>
        <select id="new-pack-universe" value={chosen} onChange={(e) => setChosen(e.currentTarget.value)}>
          {knownGames().map((g) => (
            <option key={g.universe.id} value={g.universe.id}>
              {g.universe.name || 'Sans nom'}
            </option>
          ))}
          <option value={NEW_UNIVERSE}>Nouvel univers…</option>
        </select>
        {chosen === NEW_UNIVERSE && (
          <>
            <input type="text" aria-label="Nom du nouvel univers" placeholder="Nom du nouvel univers" value={name} onInput={(e) => setName(e.currentTarget.value)} />
            <select aria-label="Départ du nouvel univers" value={blank ? 'blank' : 'copy'} onChange={(e) => setBlank(e.currentTarget.value === 'blank')}>
              <option value="copy">Copie de « {getGame().universe.name} »</option>
              <option value="blank">Vide</option>
            </select>
            <p class="muted small">{blank ? 'Sans élément du joueur ni ligne de nuit : tu composes sa fiche.' : 'Tu changes ensuite sa fiche, ses mots et ses couleurs.'}</p>
          </>
        )}
      </div>
      <Item onClick={() => create('linear')} title="Un pack qui se joue jour après jour, comme Creuxval">
        Pack linéaire
      </Item>
      <Item onClick={() => create('hub')} title="Une ville qu'on visite dans le désordre, d'où partent des expéditions, comme Salicorne">
        Hub
      </Item>
      <Item onClick={() => create('expedition')} title="Une aventure qui part d'un hub et y revient, comme le Gué-Noir">
        Expédition
      </Item>
    </>
  );
}

/** Shown only when this browser keeps an access token (read each time the menu opens). */
function DisconnectItem() {
  const settings = readSettings();
  return settings ? (
    <Item onClick={online.disconnect} title={`Effacer de ce navigateur le jeton d'accès au dépôt « ${settings.repo} »`}>
      Se déconnecter de GitHub
    </Item>
  ) : null;
}

/** The errors of the checks block the exports (warnings do not); saving is never blocked. */
function exportAllowed(): boolean {
  const errors = currentIssues().filter((i) => i.level === 'error').length;
  if (!errors) return true;
  actions.showPage('checks');
  actions.notify(`Export bloqué : ${errors} erreur${errors > 1 ? 's' : ''} à corriger dans les contrôles.`, 'error');
  return false;
}

function exportPdf(): void {
  if (exportAllowed()) void pdfExporter.exportPdf(pack(), packFormat(pack()));
}

function exportWeb(): void {
  if (exportAllowed()) void fileActions.exportWeb();
}

/** The campaign's web export is blocked while any of its packs has an error. */
function exportCampaignWeb(): void {
  if (!exportAllowed()) return;
  const blocked = campaignErrors().filter((p) => p.errors);
  if (blocked.length) {
    actions.notify(`Export bloqué : ${blocked.map((p) => `« ${p.title} » (${p.errors} erreur${p.errors > 1 ? 's' : ''})`).join(', ')}. Ouvre ces packs et leurs contrôles.`, 'error');
    return;
  }
  void fileActions.exportCampaignWeb();
}

export function Toolbar() {
  const zoom = useStore((s) => s.zoom);
  const canUndo = useStore((s) => s.history.past.length > 0);
  const canRedo = useStore((s) => s.history.future.length > 0);
  const dirty = useStore((s) => anyDirty(s));
  const campaign = useStore((s) => s.campaign);
  const folder = useStore((s) => s.campaign?.folder ?? s.folder);
  const remote = useStore((s) => s.remote);
  const place = remote ? `En ligne « ${remote.dir} »` : folder ? `Dossier « ${folder.name} »` : 'Pas encore enregistré dans un dossier';
  // Without a folder or an online copy, « enregistré » would be untrue: nothing has been saved anywhere yet.
  const saved = dirty ? 'non enregistré' : remote || folder ? 'enregistré' : 'sans modification';
  const title = useStore((s) => s.history.present.title);
  const type = useStore((s) => s.history.present.type);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const folders = canUseFolders();

  return (
    <header class="toolbar">
      <h1 title={`${title || 'Sans titre'} · pack ${PACK_TYPE_LABELS[type].toLowerCase()}`}>
        <span class="toolbar-title">
          <span class={`pack-type-tag pack-type-tag--${type}`} title="Type du pack (à changer dans la fiche du pack)">
            {PACK_TYPE_LABELS[type]}
          </span>
          {title || 'Sans titre'}
        </span>
        <small
          title={`${campaign ? `Campagne « ${campaign.title} » · ` : ''}${place}${remote ? ` (${remote.repo})` : ''} · ${saved} · la copie de travail est sauvegardée automatiquement dans le navigateur`}
        >
          {campaign ? 'Campagne · ' : ''}
          {remote ? `En ligne « ${remote.dir} »` : folder ? `« ${folder.name} »` : 'Hors dossier'} · {saved} · copie auto
        </small>
      </h1>
      <div class="toolbar-group toolbar-group--file" role="group" aria-label="Fichier">
        <Menu label="Fichier">
          <NewPackItems />
          <hr />
          {folders && (
            <Item
              onClick={() => void fileActions.openFolder()}
              title="Ouvrir le dossier d'un pack, ou d'une campagne (fichier du jeu et un sous-dossier par pack), et y enregistrer ensuite"
            >
              Ouvrir un dossier (pack ou campagne)…
            </Item>
          )}
          <Item onClick={() => folderInput.current?.click()} title="Importer un dossier de pack (pack.json et images) ou de campagne">
            Importer un dossier…
          </Item>
          <Item onClick={() => fileInput.current?.click()} title="Importer un pack.json ou un fichier de campagne">
            Importer un fichier…
          </Item>
          <hr />
          <Item onClick={() => actions.showPage('universes')} title="Tous les univers de ce navigateur : les copier, les exporter, voir lesquels sont sauvegardés">
            Mes univers
          </Item>
          <hr />
          <Item onClick={() => void online.openOnline()} title="Ouvrir un pack, une campagne ou un univers de ton dépôt GitHub">
            Ouvrir en ligne (GitHub)…
          </Item>
          <hr />
          <Item onClick={() => void fileActions.save()} title={remote ? 'Enregistrer en ligne, dans ton dépôt GitHub (Ctrl+S)' : folders ? 'Enregistrer dans le dossier du pack (Ctrl+S)' : 'Télécharger le pack (Ctrl+S)'}>
            Enregistrer <kbd>Ctrl+S</kbd>
          </Item>
          {folders && <Item onClick={() => void fileActions.save(true)}>Enregistrer sous…</Item>}
          {!remote && (
            <Item onClick={() => void online.saveOnline()} title="Enregistrer dans ton dépôt GitHub, pour retrouver le pack sur un autre ordinateur">
              Enregistrer en ligne (GitHub)…
            </Item>
          )}
          <hr />
          <p class="menu-heading" role="presentation">Exemples</p>
          <Item onClick={() => void fileActions.openExample()} title="Le pack 1 complet, repris du prototype">
            Creuxval
          </Item>
          <Item onClick={() => void fileActions.openExampleCampaign()} title="Creuxval, le hub de Salicorne et ses deux expéditions, retours compris">
            Campagne La route du sel
          </Item>
          <DisconnectItem />
        </Menu>
        <Menu label="Exporter">
          {campaign ? (
            <>
              <Item onClick={() => void fileActions.exportCampaign()} title="Télécharger toute la campagne en un seul fichier : fichier du jeu et packs, images comprises">
                Campagne autonome (.json)
              </Item>
              <Item onClick={() => void fileActions.exportPackFile()} title="Télécharger le pack affiché seul, images comprises">
                Ce pack seul (.json)
              </Item>
            </>
          ) : (
            <Item onClick={() => void fileActions.exportFile()} title="Télécharger un pack.json autonome, images comprises">
              Fichier autonome (.json)
            </Item>
          )}
          <hr />
          <Item onClick={exportPdf} title="Une face par page, au format du pack. Bloqué tant que les contrôles signalent une erreur.">
            {pdfExporter.label}
          </Item>
          <Item onClick={exportWeb} title="Un seul fichier .html, jouable dans un navigateur, hors ligne. Bloqué tant que les contrôles signalent une erreur.">
            {webExporter.label}
          </Item>
          {campaign && campaign.entries.length > 1 && (
            <Item onClick={exportCampaignWeb} title="Tous les packs de la campagne dans un seul fichier .html, avec un onglet par pack, comme le prototype. Bloqué tant qu'un pack a une erreur.">
              {webExporter.campaignLabel}
            </Item>
          )}
        </Menu>
        <ChecksButton />
        <button type="button" title="Jouer le pack à l'écran : cases, compteurs, dés" onClick={() => actions.showPage('play')}>
          Mode test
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
        <button type="button" class="icon-button" disabled={!canUndo} onClick={actions.undo} title="Annuler (Ctrl+Z)" aria-label="Annuler">
          ↶
        </button>
        <button type="button" class="icon-button" disabled={!canRedo} onClick={actions.redo} title="Rétablir (Ctrl+Maj+Z)" aria-label="Rétablir">
          ↷
        </button>
      </div>
      <div class="toolbar-group">
        <label title="Zoom des faces">
          <span class="visually-hidden">Zoom</span>
          <select value={String(zoom)} onChange={(e) => actions.setZoom(e.currentTarget.value === 'fit' ? 'fit' : Number(e.currentTarget.value))}>
            <option value="fit">Ajuster</option>
            <option value="0.5">50 %</option>
            <option value="0.75">75 %</option>
            <option value="1">100 %</option>
          </select>
        </label>
      </div>
    </header>
  );
}
