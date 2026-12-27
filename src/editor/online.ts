/**
 * « Ouvrir en ligne » and « Enregistrer en ligne »: links the editor state to
 * the author's GitHub repository (github.ts). Everything goes through one
 * modal dialog, shown by ui/Online.tsx from `state.online`; it blocks the
 * editor while a pack is read or saved, so the pack cannot change meanwhile.
 */
import { GAME_FILE_NAME, getGame, gameOf, parseGame, serializeGame, type Game } from '../model/game';
import { loadPack, notify, showPage } from './actions';
import { packDir } from './campaign';
import { campaignToSave, confirmDiscard, migrationNotice, openCampaign } from './fileActions';
import { loadCampaignFrom, loadPackFrom, campaignFiles, packFiles } from './files';
import * as github from './github';
import { getState, pack, setState } from './store';
import { receiveUniverse, replaceUniverse } from './universe';
import { fingerprint, linkOf, noteCopy, noteLink } from './universeSaves';

/** `universe`: id of the universe saved by itself; without it, the open pack or campaign is. */
export type OnlineDialog =
  /** `then`: what the author asked for before having to connect. */
  | { kind: 'connect'; then: 'open' | 'save'; universe?: string; error?: string }
  | { kind: 'busy'; text: string }
  | { kind: 'list'; repo: string; projects: github.OnlineProject[] }
  | { kind: 'name'; name: string; universe?: string; error?: string }
  | { kind: 'conflict'; dir: string; gone: boolean; universe?: string };

const show = (online: OnlineDialog | undefined) => setState({ online });
export const closeDialog = (): void => show(undefined);

/** Snapshot behind the list shown: what is opened is what was listed. */
let listed: github.Snapshot | undefined;

/** Closes the dialog on an error; a refused token leads back to the connection. */
function fail(error: unknown, then: 'open' | 'save', universe?: string): void {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof github.GitHubError && error.kind === 'auth') {
    show({ kind: 'connect', then, universe, error: message });
    return;
  }
  closeDialog();
  notify(message, 'error');
}

// ---- Connection ----

export async function connect(repoText: string, token: string, then: 'open' | 'save', universe?: string): Promise<void> {
  const repo = github.parseRepo(repoText);
  if (!repo || !token.trim()) {
    show({ kind: 'connect', then, universe, error: !repo ? 'Écris le dépôt sous la forme « compte/depot ».' : "Colle le jeton d'accès." });
    return;
  }
  show({ kind: 'busy', text: 'Connexion à GitHub…' });
  try {
    const { settings, isPublic } = await github.connect(repo, token.trim());
    if (isPublic && !confirm(`Le dépôt « ${settings.repo} » est public : tout le monde pourra lire tes packs. L'utiliser quand même ?`)) {
      show({ kind: 'connect', then, universe });
      return;
    }
    github.writeSettings(settings);
  } catch (e) {
    show({ kind: 'connect', then, universe, error: e instanceof Error ? e.message : String(e) });
    return;
  }
  await (then === 'open' ? openOnline() : universe ? saveUniverseOnline(universe) : saveOnline());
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
  if (project.kind === 'universe') {
    await loadUniverse(remote, read);
    return;
  }
  if (project.kind === 'campaign') {
    const campaign = await loadCampaignFrom(dir.split('/').pop()!, project.packs, read);
    const apart = campaign.game && (await differingCopy(settings, snapshot, campaign.game));
    if (!(await openCampaign(campaign, { where: 'online', label: dir }, undefined, ' depuis GitHub'))) return;
    setState({ remote });
    if (apart) notify(`${getState().notice?.text ?? ''} Son univers n'est pas le même que celui enregistré seul dans « ${apart} » : la campagne utilise le sien.`);
    return;
  }
  const loaded = await loadPackFrom(read);
  if (!loaded) throw new Error('Ce dossier ne contient pas de pack.');
  loadPack(loaded.pack, loaded.assets);
  setState({ remote, dirty: loaded.migratedFrom !== undefined });
  notify(`Pack ouvert depuis GitHub (« ${dir} »).${migrationNotice([loaded])}`);
}

async function readGameIn(read: (path: string) => Promise<Blob | undefined>): Promise<Game> {
  const file = await read(GAME_FILE_NAME);
  if (!file) throw new Error("Ce dossier ne contient pas de fichier du jeu.");
  return parseGame(await file.text());
}

/** The folder where the universe of a campaign is also saved by itself, when it does not say the same thing. */
async function differingCopy(settings: github.GitHubSettings, snapshot: github.Snapshot, game: Game): Promise<string | undefined> {
  for (const { kind, dir } of github.listProjects(snapshot)) {
    if (kind !== 'universe') continue;
    try {
      const other = await readGameIn((path) => github.readFile(settings, snapshot, `${dir}/${path}`));
      if (other.universe.id === game.universe.id && fingerprint(other) !== fingerprint(game)) return dir;
    } catch (e) {
      // A universe that cannot be read does not keep a campaign from opening.
      if (e instanceof github.GitHubError) throw e;
    }
  }
  return undefined;
}

/** A universe saved by itself joins those of the browser; the open pack stays. */
async function loadUniverse(remote: github.RemoteLink, read: (path: string) => Promise<Blob | undefined>): Promise<void> {
  const game = await readGameIn(read);
  const received = await receiveUniverse(game);
  if (!received) return;
  const { id, name } = game.universe;
  // A copy under another name is another universe: it is not saved in the folder of this one.
  if (received.answer !== 'both') noteLink(id, { ...remote, mark: fingerprint(game) });
  if (!received.answer || received.answer === 'theirs') noteCopy(game, { where: 'online', label: remote.dir, read: true });
  showPage('universes');
  notify(received.answer === 'mine' ? `Ta version de « ${name} » est gardée.` : `Univers « ${received.game.universe.name} » ouvert depuis GitHub : tu peux y créer un pack.`);
}

export async function openProject(project: github.OnlineProject): Promise<void> {
  const settings = github.readSettings();
  if (!settings || !listed || (project.kind !== 'universe' && !confirmDiscard())) return;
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

/** After a conflict on a universe: replaces the browser's version with the one online. */
export async function reloadUniverse(id: string): Promise<void> {
  const settings = github.readSettings();
  const link = linkOf(id);
  if (!settings || !link || !confirm('Ta version de cet univers sera remplacée par celle en ligne. Continuer ?')) return;
  show({ kind: 'busy', text: 'Ouverture…' });
  try {
    const snapshot = await github.readSnapshot(settings);
    const tree = snapshot.folders.get(link.dir);
    if (!tree) throw new Error(`Le dossier « ${link.dir} » n'existe plus en ligne.`);
    const game = await readGameIn((path) => github.readFile(settings, snapshot, `${link.dir}/${path}`));
    if (game.universe.id !== id) throw new Error(`Le dossier « ${link.dir} » contient maintenant un autre univers.`);
    replaceUniverse(game);
    noteLink(id, { ...link, tree, mark: fingerprint(game) });
    noteCopy(game, { where: 'online', label: link.dir, read: true });
    closeDialog();
    notify(`Univers « ${game.universe.name} » rechargé depuis GitHub.`);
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

const folderName = (title: string): string => title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+|\.+$/g, '').trim();

function suggestedName(): string {
  const c = getState().campaign;
  return c ? folderName(c.title) || 'Campagne' : packDir(pack());
}

/** Asks for the name of a new folder: first save online, or a copy after a conflict. */
export function askName(copy = false, universe?: string): void {
  if (universe) {
    const own = folderName(`Univers ${gameOf({ id: universe })?.universe.name ?? ''}`);
    show({ kind: 'name', universe, name: copy ? `${linkOf(universe)?.dir.split('/').pop() ?? own}-copie` : own });
    return;
  }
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

/** Saves a universe by itself, without its packs: in its folder, or in a new one. */
export async function saveUniverseOnline(id: string): Promise<void> {
  const settings = github.readSettings();
  const link = linkOf(id);
  if (!settings) show({ kind: 'connect', then: 'save', universe: id });
  else if (link?.repo === settings.repo) await writeUniverse(settings, id, link.dir, link.tree);
  else askName(false, id);
}

async function writeUniverse(settings: github.GitHubSettings, id: string, dir: string, base?: string): Promise<void> {
  const game = gameOf({ id });
  if (!game) return;
  show({ kind: 'busy', text: 'Enregistrement en ligne…' });
  try {
    const { name } = game.universe;
    const tree = await github.saveFolder(settings, { dir, base, files: [{ path: GAME_FILE_NAME, data: serializeGame(game) }], message: `Enregistre l'univers « ${name || 'Sans nom'} »` });
    noteLink(id, { repo: settings.repo, dir, tree, mark: fingerprint(game) });
    noteCopy(game, { where: 'online', label: dir });
    closeDialog();
    notify(`Univers « ${name} » enregistré en ligne dans « ${dir} » (${settings.repo}). Les packs n'y sont pas.`);
  } catch (e) {
    if (e instanceof github.ConflictError) show({ kind: 'conflict', dir, gone: e.gone, universe: id });
    else if (e instanceof github.NameTakenError) show({ kind: 'name', name: dir, universe: id, error: e.message });
    else fail(e, 'save', id);
  }
}

export async function saveAs(typed: string, universe?: string): Promise<void> {
  const settings = github.readSettings();
  if (!settings) return;
  const name = typed.trim().normalize('NFC');
  const error = nameProblem(name);
  if (error) show({ kind: 'name', name, universe, error });
  else if (universe) await writeUniverse(settings, universe, name);
  else await write(settings, name);
}

async function write(settings: github.GitHubSettings, dir: string, base?: string): Promise<void> {
  show({ kind: 'busy', text: 'Enregistrement en ligne…' });
  try {
    const campaign = getState().campaign;
    const game = getGame();
    const files = campaign ? campaignFiles(campaignToSave(), game) : packFiles(pack(), getState().assets);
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
    let apart = '';
    if (campaign) {
      noteCopy(game, { where: 'online', label: dir });
      const link = linkOf(game.universe.id);
      if (link?.repo === settings.repo && link.mark !== fingerprint(game)) apart = ` L'univers enregistré seul dans « ${link.dir} » n'est plus le même : mets-le à jour depuis « Mes univers », si tu veux.`;
    }
    closeDialog();
    notify(`${campaign ? 'Campagne enregistrée' : 'Pack enregistré'} en ligne dans « ${dir} » (${settings.repo}).${apart}`);
  } catch (e) {
    if (e instanceof github.ConflictError) show({ kind: 'conflict', dir, gone: e.gone });
    else if (e instanceof github.NameTakenError) show({ kind: 'name', name: dir, error: e.message });
    else fail(e, 'save');
  }
}
