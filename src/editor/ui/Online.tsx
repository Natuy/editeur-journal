/** The dialog of the online storage (online.ts): connection, list, folder name, conflict, progress. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { readSettings, type OnlineProject } from '../github';
import * as online from '../online';
import type { OnlineDialog } from '../online';
import { useStore } from '../store';

const TITLES: Record<OnlineDialog['kind'], string> = {
  connect: 'Se connecter à GitHub',
  busy: 'GitHub',
  list: 'Ouvrir en ligne',
  name: 'Enregistrer en ligne',
  conflict: 'La version en ligne a changé',
};

function ErrorLine({ children }: { children?: string }) {
  return children ? (
    <p class="dialog-error" role="alert">
      {children}
    </p>
  ) : null;
}

function Buttons({ children }: { children?: ComponentChildren }) {
  return (
    <div class="dialog-buttons">
      <button type="button" onClick={online.closeDialog}>
        Annuler
      </button>
      {children}
    </div>
  );
}

function Connect({ dialog }: { dialog: OnlineDialog & { kind: 'connect' } }) {
  const [repo, setRepo] = useState(() => readSettings()?.repo ?? '');
  const [token, setToken] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void online.connect(repo, token, dialog.then, dialog.universe);
      }}
    >
      <p>Tes packs sont enregistrés dans un dépôt GitHub privé, à toi. À faire une fois par navigateur :</p>
      <ol>
        <li>
          <a href="https://github.com/new" target="_blank" rel="noreferrer">
            Crée un dépôt
          </a>{' '}
          privé, réservé aux packs, avec un fichier README.
        </li>
        <li>
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
            Crée un jeton d'accès
          </a>{' '}
          limité à ce dépôt (<i>Only select repositories</i>), avec la seule permission <i>Contents : Read and write</i>.
        </li>
      </ol>
      <label>
        Dépôt
        <input type="text" value={repo} placeholder="compte/mes-packs" autocomplete="off" spellcheck={false} onInput={(e) => setRepo(e.currentTarget.value)} />
      </label>
      <label>
        Jeton d'accès
        <input type="password" value={token} placeholder="github_pat_…" autocomplete="off" onInput={(e) => setToken(e.currentTarget.value)} />
      </label>
      <p class="dialog-hint">Le jeton reste dans ce navigateur, jusqu'à ce que tu te déconnectes. Évite un ordinateur partagé.</p>
      <ErrorLine>{dialog.error}</ErrorLine>
      <Buttons>
        <button type="submit" class="dialog-main">
          Se connecter
        </button>
      </Buttons>
    </form>
  );
}

const kindLabel = (p: OnlineProject): string =>
  p.kind === 'campaign' ? `Campagne · ${p.packs.length} pack${p.packs.length > 1 ? 's' : ''}` : p.kind === 'pack' ? 'Pack' : 'Univers, sans pack';

function Projects({ projects }: { projects: OnlineProject[] }) {
  return (
    <ul class="dialog-list">
      {projects.map((p) => (
        <li key={p.dir}>
          <button type="button" onClick={() => void online.openProject(p)}>
            <b>{p.dir}</b>
            <small>{kindLabel(p)}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

function List({ dialog }: { dialog: OnlineDialog & { kind: 'list' } }) {
  const universes = dialog.projects.filter((p) => p.kind === 'universe');
  const packs = dialog.projects.filter((p) => p.kind !== 'universe');
  return (
    <>
      <p class="dialog-hint">
        Dépôt « {dialog.repo} » ·{' '}
        <button type="button" class="link" onClick={online.disconnect}>
          Se déconnecter
        </button>
      </p>
      {packs.length > 0 && <Projects projects={packs} />}
      {universes.length > 0 && (
        <>
          <h3>Univers seuls</h3>
          <Projects projects={universes} />
        </>
      )}
      {!dialog.projects.length && (
        <p>Aucun pack dans ce dépôt pour l'instant. Ouvre un pack, puis choisis « Enregistrer en ligne » dans le menu Exporter.</p>
      )}
      <Buttons />
    </>
  );
}

function Name({ dialog }: { dialog: OnlineDialog & { kind: 'name' } }) {
  const [name, setName] = useState(dialog.name);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void online.saveAs(name, dialog.universe);
      }}
    >
      <label>
        Nom du nouveau dossier en ligne
        <input type="text" value={name} autocomplete="off" onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <p class="dialog-hint">
        {dialog.universe ? "Ce dossier ne contiendra que l'univers : sa fiche du joueur, ses mots, son apparence. Les packs s'enregistrent à part." : 'Ensuite, « Enregistrer » (Ctrl+S) enregistrera à cet endroit.'}
      </p>
      <ErrorLine>{dialog.error}</ErrorLine>
      <Buttons>
        <button type="submit" class="dialog-main">
          Enregistrer
        </button>
      </Buttons>
    </form>
  );
}

function Conflict({ dialog }: { dialog: OnlineDialog & { kind: 'conflict' } }) {
  return (
    <>
      <p>
        {dialog.gone
          ? `Le dossier « ${dialog.dir} » a été supprimé en ligne depuis que tu l'as ouvert.`
          : `Le dossier « ${dialog.dir} » a été modifié en ligne depuis que tu l'as ouvert, par exemple depuis un autre ordinateur.`}{' '}
        Rien n'a été enregistré.
      </p>
      <Buttons>
        {!dialog.gone && (
          <button type="button" onClick={() => void (dialog.universe ? online.reloadUniverse(dialog.universe) : online.reloadOnline())}>
            Recharger la version en ligne
          </button>
        )}
        <button type="button" class="dialog-main" onClick={() => online.askName(true, dialog.universe)}>
          Enregistrer ma version comme copie…
        </button>
      </Buttons>
    </>
  );
}

function Modal({ dialog }: { dialog: OnlineDialog }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  /** Escape or « back »: goes through the state; a read or a save under way cannot be closed. */
  const dismiss = (e: Event) => {
    e.preventDefault();
    if (dialog.kind !== 'busy') online.closeDialog();
  };
  return (
    <dialog
      ref={ref}
      class="dialog"
      aria-labelledby="online-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') dismiss(e);
      }}
      onCancel={dismiss}
    >
      <h2 id="online-title">{dialog.kind === 'conflict' && dialog.gone ? 'Dossier supprimé en ligne' : TITLES[dialog.kind]}</h2>
      {dialog.kind === 'connect' && <Connect dialog={dialog} />}
      {dialog.kind === 'busy' && <p role="status">{dialog.text}</p>}
      {dialog.kind === 'list' && <List dialog={dialog} />}
      {dialog.kind === 'name' && <Name dialog={dialog} />}
      {dialog.kind === 'conflict' && <Conflict dialog={dialog} />}
    </dialog>
  );
}

export function OnlineDialogs() {
  const dialog = useStore((s) => s.online);
  // A new element for each step: its focus starts on the step's first control.
  return dialog ? <Modal key={dialog.kind} dialog={dialog} /> : null;
}
