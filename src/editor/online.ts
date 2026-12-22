/**
 * « Ouvrir en ligne » and « Enregistrer en ligne »: links the editor state to
 * the author's GitHub repository (github.ts). Everything goes through one
 * modal dialog, shown by ui/Online.tsx from `state.online`; it blocks the
 * editor while a pack is read or saved, so the pack cannot change meanwhile.
 */
import { getGame } from '../model/game';
import { loadPack, notify } from './actions';
import { packDir } from './campaign';
import { campaignToSave, confirmDiscard, migrationNotice, openCampaign } from './fileActions';
import { loadCampaignFrom, loadPackFrom, campaignFiles, packFiles } from './files';
import * as github from './github';
import { getState, pack, setState } from './store';

export type OnlineDialog =
  /** `then`: what the author asked for before having to connect. */
  | { kind: 'connect'; then: 'open' | 'save'; error?: string }
  | { kind: 'busy'; text: string }
  | { kind: 'list'; repo: string; projects: github.OnlineProject[] }
  | { kind: 'name'; name: string; error?: string }
  | { kind: 'conflict'; dir: string; gone: boolean };

const show = (online: OnlineDialog | undefined) => setState({ online });
export const closeDialog = (): void => show(undefined);

/** Snapshot behind the list shown: what is opened is what was listed. */
let listed: github.Snapshot | undefined;

/** Closes the dialog on an error; a refused token leads back to the connection. */
function fail(error: unknown, then: 'open' | 'save'): void {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof github.GitHubError && error.kind === 'auth') {
    show({ kind: 'connect', then, error: message });
    return;
  }
  closeDialog();
  notify(message, 'error');
}

// ---- Connection ----

export async function connect(repoText: string, token: string, then: 'open' | 'save'): Promise<void> {
  const repo = github.parseRepo(repoText);
  if (!repo || !token.trim()) {
    show({ kind: 'connect', then, error: !repo ? 'Écris le dépôt sous la forme « compte/depot ».' : "Colle le jeton d'accès." });
    return;
  }
  show({ kind: 'busy', text: 'Connexion à GitHub…' });
  try {
    const { settings, isPublic } = await github.connect(repo, token.trim());
    if (isPublic && !confirm(`Le dépôt « ${settings.repo} » est public : tout le monde pourra lire tes packs. L'utiliser quand même ?`)) {
      show({ kind: 'connect', then });
      return;
    }
    github.writeSettings(settings);
  } catch (e) {
    show({ kind: 'connect', then, error: e instanceof Error ? e.message : String(e) });
    return;
  }
  await (then === 'open' ? openOnline() : saveOnline());
}

export function disconnect(): void {
  github.writeSettings(undefined);
  listed = undefined;
  closeDialog();
  notify("Déconnecté de GitHub : le jeton d'accès est effacé de ce navigateur.");
}

// ---- Opening ----

export async function openOnline(): Promise<void> {
  const settings = github.readSettings();
  if (!settings) {
    show({ kind: 'connect', then: 'open' });
    return;
  }
  show({ kind: 'busy', text: 'Lecture du dépôt…' });
  try {
    listed = await github.readSnapshot(settings);
    show({ kind: 'list', repo: settings.repo, projects: github.listProjects(listed) });
  } catch (e) {
    fail(e, 'open');
  }
}

async function load(settings: github.GitHubSettings, snapshot: github.Snapshot, project: github.OnlineProject): Promise<void> {
  const { dir } = project;
  const read = (path: string) => github.readFile(settings, snapshot, `${dir}/${path}`);
  const remote: github.RemoteLink = { repo: settings.repo, dir, tree: snapshot.folders.get(dir)! };
  if (project.kind === 'campaign') {
    openCampaign(await loadCampaignFrom(dir.split('/').pop()!, project.packs, read), undefined, ' depuis GitHub');
    setState({ remote });
    return;
  }
  const loaded = await loadPackFrom(read);
  if (!loaded) throw new Error('Ce dossier ne contient pas de pack.');
  loadPack(loaded.pack, loaded.assets);
  setState({ remote, dirty: loaded.migratedFrom !== undefined });
  notify(`Pack ouvert depuis GitHub (« ${dir} »).${migrationNotice([loaded.migratedFrom])}`);
}

export async function openProject(project: github.OnlineProject): Promise<void> {
  const settings = github.readSettings();
  if (!settings || !listed || !confirmDiscard()) return;
  show({ kind: 'busy', text: 'Ouverture…' });
  try {
    await load(settings, listed, project);
    closeDialog();
  } catch (e) {
    fail(e, 'open');
  }
}

/** After a conflict: replaces the working copy with the version online. */
export async function reloadOnline(): Promise<void> {
  const settings = github.readSettings();
  const remote = getState().remote;
  if (!settings || !remote || !confirm('Tes modifications non enregistrées seront perdues. Recharger la version en ligne ?')) return;
  show({ kind: 'busy', text: 'Ouverture…' });
  try {
    const snapshot = await github.readSnapshot(settings);
    const project = github.listProjects(snapshot).find((p) => p.dir === remote.dir);
    if (!project) throw new Error(`Le dossier « ${remote.dir} » n'existe plus en ligne.`);
    await load(settings, snapshot, project);
    closeDialog();
  } catch (e) {
    fail(e, 'open');
  }
}

// ---- Saving ----

/** Why a name cannot be a folder of the repository; undefined when it can. */
export function nameProblem(name: string): string | undefined {
  if (!name) return 'Donne un nom au dossier.';
  if (/[\\/:*?"<>|\u0000-\u001f]/.test(name)) return 'Le nom ne peut pas contenir \\ / : * ? " < > |.';
  if (name.startsWith('.') || name.endsWith('.')) return 'Le nom ne peut pas commencer ni finir par un point.';
  return undefined;
}

function suggestedName(): string {
  const c = getState().campaign;
  return c ? c.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+|\.+$/g, '').trim() || 'Campagne' : packDir(pack());
}

/** Asks for the name of a new folder: first save online, or a copy after a conflict. */
export function askName(copy = false): void {
  show({ kind: 'name', name: copy ? `${getState().remote?.dir.split('/').pop() ?? suggestedName()}-copie` : suggestedName() });
}

/** Saves to the folder the pack comes from, or asks where to when it is not online yet. */
export async function saveOnline(): Promise<void> {
  const settings = github.readSettings();
  const remote = getState().remote;
  if (!settings) show({ kind: 'connect', then: 'save' });
  else if (remote?.repo === settings.repo) await write(settings, remote.dir, remote.tree);
  else askName();
}

export async function saveAs(typed: string): Promise<void> {
  const settings = github.readSettings();
  if (!settings) return;
  const name = typed.trim().normalize('NFC');
  const error = nameProblem(name);
  if (error) show({ kind: 'name', name, error });
  else await write(settings, name);
}

async function write(settings: github.GitHubSettings, dir: string, base?: string): Promise<void> {
  show({ kind: 'busy', text: 'Enregistrement en ligne…' });
  try {
    const campaign = getState().campaign;
    const files = campaign ? campaignFiles(campaignToSave(), getGame()) : packFiles(pack(), getState().assets);
    const saved = pack();
    const tree = await github.saveFolder(settings, {
      dir,
      base,
      files,
      // Removed packs are erased only from the folder that holds them.
      removedDirs: base === undefined ? [] : campaign?.removedDirs,
      message: `Enregistre « ${campaign?.title ?? (saved.title || 'Sans titre')} »`,
    });
    // From now on « Enregistrer » saves here: a pack has one place, on disk or online.
    setState((s) => {
      const c = s.campaign;
      return {
        remote: { repo: settings.repo, dir, tree },
        folder: undefined,
        // A field may hand over its text late: what came after the save is not saved.
        dirty: s.history.present !== saved,
        ...(c ? { campaign: { ...c, folder: undefined, removedDirs: undefined, entries: c.entries.map((e) => ({ ...e, dirty: false })) } } : {}),
      };
    });
    closeDialog();
    notify(`${campaign ? 'Campagne enregistrée' : 'Pack enregistré'} en ligne dans « ${dir} » (${settings.repo}).`);
  } catch (e) {
    if (e instanceof github.ConflictError) show({ kind: 'conflict', dir, gone: e.gone });
    else if (e instanceof github.NameTakenError) show({ kind: 'name', name: dir, error: e.message });
    else fail(e, 'save');
  }
}
