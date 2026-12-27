/**
 * Online storage: a GitHub repository of the author, read and written from
 * the browser through GitHub's REST API. The repository holds the same
 * folders as the author's machine: one per pack (pack.json + images/), or
 * one per campaign (jeu.json + one sub-folder per pack), or one per universe
 * saved by itself (jeu.json alone).
 *
 * A save is a single commit, so a cut in the middle never leaves a pack half
 * saved, and it is refused when the folder changed online since it was read.
 *
 * This module knows neither the editor state nor its interface.
 */
import { PACK_FILE_NAME } from '../model/file';
import { GAME_FILE_NAME } from '../model/game';

const API = 'https://api.github.com';
const SETTINGS_KEY = 'editeur-journal/github';

export interface GitHubSettings {
  /** « owner/name ». */
  repo: string;
  branch: string;
  /** Fine-grained access token. Kept by this browser only: never in a pack, an export or the automatic save. */
  token: string;
}

/** Where the open pack or campaign is stored online, and the version it was read from or saved to. */
export interface RemoteLink {
  repo: string;
  /** Its folder in the repository. */
  dir: string;
  /** Git tree of that folder: changes as soon as one of its files does. */
  tree: string;
}

export type GitHubErrorKind = 'auth' | 'forbidden' | 'missing' | 'empty' | 'network' | 'other';

export class GitHubError extends Error {
  constructor(
    readonly kind: GitHubErrorKind,
    message: string,
  ) {
    super(message);
  }
}

/** The folder changed online since it was opened (or was deleted: `gone`). Nothing was written. */
export class ConflictError extends Error {
  constructor(readonly gone: boolean) {
    super(gone ? 'Ce dossier a été supprimé en ligne.' : 'La version en ligne a changé depuis son ouverture.');
  }
}

/** A new folder was asked for, but its name is taken online. Nothing was written. */
export class NameTakenError extends Error {
  constructor(dir: string) {
    super(`Le dossier « ${dir} » existe déjà en ligne : choisis un autre nom.`);
  }
}

// ---- Settings ----

export function readSettings(): GitHubSettings | undefined {
  try {
    const s = JSON.parse(globalThis.localStorage?.getItem(SETTINGS_KEY) ?? 'null');
    return s && s.repo && s.branch && s.token ? { repo: s.repo, branch: s.branch, token: s.token } : undefined;
  } catch {
    return undefined;
  }
}

export function writeSettings(settings: GitHubSettings | undefined): void {
  if (settings) localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  else localStorage.removeItem(SETTINGS_KEY);
}

/** « owner/name » from what the author typed: that form, or the address of the repository. */
export function parseRepo(text: string): string | undefined {
  const m = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(text.trim());
  return m ? `${m[1]}/${m[2]}` : undefined;
}

// ---- API ----

interface Failure {
  status: number;
  message: string;
}

function errorFor({ status, message }: Failure, headers: Headers): GitHubError {
  if (status === 401) return new GitHubError('auth', "GitHub refuse le jeton d'accès : il est faux, expiré ou révoqué. Crée-en un nouveau et reconnecte-toi.");
  if (status === 429 || (status === 403 && (headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(message))))
    return new GitHubError('other', 'GitHub limite le nombre de demandes : réessaie dans quelques minutes.');
  if (status === 403) return new GitHubError('forbidden', "Le jeton d'accès n'a pas le droit de faire cela : il lui faut la permission « Contents : Read and write » sur ce dépôt.");
  if (status === 404) return new GitHubError('missing', "Dépôt introuvable : vérifie son nom, et que le jeton d'accès le concerne bien.");
  if (status === 409) return new GitHubError('empty', 'Ce dépôt est vide : ajoute-lui un fichier README sur GitHub, puis réessaie.');
  return new GitHubError('other', `GitHub a répondu par une erreur (${status}${message ? ` : ${message}` : ''}).`);
}

type Credentials = Pick<GitHubSettings, 'repo' | 'token'>;

async function request(c: Credentials, path: string, init: { method?: string; body?: unknown; raw?: boolean } = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API}/repos/${c.repo}${path}`, {
      method: init.method ?? 'GET',
      // GitHub lets browsers keep answers for a minute: a change made elsewhere would go unseen.
      cache: 'no-store',
      headers: {
        Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        Authorization: `Bearer ${c.token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    });
  } catch {
    throw new GitHubError('network', 'GitHub est injoignable : vérifie la connexion à Internet. Ton travail reste gardé dans le navigateur.');
  }
  if (res.ok) return res;
  const message = await res.json().then(
    (b: { message?: string }) => b.message ?? '',
    () => '',
  );
  throw Object.assign(errorFor({ status: res.status, message }, res.headers), { status: res.status });
}

async function call<T>(c: Credentials, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  return (await request(c, path, init)).json() as Promise<T>;
}

const refPath = (branch: string) => `heads/${branch.split('/').map(encodeURIComponent).join('/')}`;

async function headCommit(s: GitHubSettings): Promise<string> {
  return (await call<{ object: { sha: string } }>(s, `/git/ref/${refPath(s.branch)}`)).object.sha;
}

/** Checks the repository and the token; gives the settings to keep and whether everybody can read the repository. */
export async function connect(repo: string, token: string): Promise<{ settings: GitHubSettings; isPublic: boolean }> {
  const info = await call<{ full_name: string; default_branch: string; private: boolean }>({ repo, token }, '');
  const settings = { repo: info.full_name, branch: info.default_branch, token };
  await headCommit(settings); // an empty repository is reported now, not at the first save
  return { settings, isPublic: !info.private };
}

// ---- Reading ----

/** Every file and folder of the repository at one commit. */
export interface Snapshot {
  commit: string;
  /** Root tree. */
  root: string;
  /** Path → blob. */
  files: ReadonlyMap<string, string>;
  /** Path → tree. */
  folders: ReadonlyMap<string, string>;
}

async function readTree(s: GitHubSettings, tree: string): Promise<Pick<Snapshot, 'files' | 'folders'>> {
  const data = await call<{ truncated: boolean; tree: { path: string; type: string; sha: string }[] }>(s, `/git/trees/${tree}?recursive=1`);
  if (data.truncated) throw new GitHubError('other', 'Ce dépôt contient trop de fichiers : utilise un dépôt réservé aux packs.');
  const files = new Map<string, string>();
  const folders = new Map<string, string>();
  for (const e of data.tree) (e.type === 'tree' ? folders : files).set(e.path, e.sha);
  return { files, folders };
}

export async function readSnapshot(s: GitHubSettings): Promise<Snapshot> {
  const commit = await headCommit(s);
  const root = (await call<{ tree: { sha: string } }>(s, `/git/commits/${commit}`)).tree.sha;
  return { commit, root, ...(await readTree(s, root)) };
}

/** What can be opened in the repository. */
export interface OnlineProject {
  kind: 'pack' | 'campaign' | 'universe';
  dir: string;
  /** Campaign only: the sub-folder of every pack. */
  packs: string[];
}

/** A folder with a pack.json is a pack; a folder whose sub-folders have one is a campaign; one with a game file and no pack is a universe. */
export function listProjects(snapshot: Pick<Snapshot, 'files'>): OnlineProject[] {
  const dirs = [...snapshot.files.keys()].filter((p) => p.endsWith(`/${PACK_FILE_NAME}`)).map((p) => p.slice(0, -PACK_FILE_NAME.length - 1));
  const projects = new Map<string, OnlineProject>();
  for (const dir of dirs) {
    const cut = dir.lastIndexOf('/');
    const parent = cut < 0 ? '' : dir.slice(0, cut);
    if (!parent) projects.set(dir, { kind: 'pack', dir, packs: [] });
  }
  for (const dir of dirs) {
    const cut = dir.lastIndexOf('/');
    if (cut < 0) continue;
    const parent = dir.slice(0, cut);
    const known = projects.get(parent);
    if (known?.kind === 'pack') continue; // as on disk, the folder's own pack.json comes first
    if (known) known.packs.push(dir.slice(cut + 1));
    else projects.set(parent, { kind: 'campaign', dir: parent, packs: [dir.slice(cut + 1)] });
  }
  for (const path of snapshot.files.keys()) {
    const dir = path.slice(0, -GAME_FILE_NAME.length - 1);
    if (path === `${dir}/${GAME_FILE_NAME}` && !projects.has(dir)) projects.set(dir, { kind: 'universe', dir, packs: [] });
  }
  return [...projects.values()].sort((a, b) => a.dir.localeCompare(b.dir, 'fr'));
}

/** Reads one file of the snapshot; undefined when it does not exist. */
export async function readFile(s: GitHubSettings, snapshot: Snapshot, path: string): Promise<Blob | undefined> {
  const sha = snapshot.files.get(path);
  return sha ? (await request(s, `/git/blobs/${sha}`, { raw: true })).blob() : undefined;
}

// ---- Writing ----

export interface FileToWrite {
  /** Relative to the saved folder. */
  path: string;
  data: Blob | string;
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Git's identifier of a file's content: tells which files are already online. */
export async function blobSha(bytes: Uint8Array): Promise<string> {
  const header = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(header.length + bytes.length);
  all.set(header);
  all.set(bytes, header.length);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', all));
  return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Moves the branch to the commit; false when the branch moved in the meantime. */
async function moveBranch(s: GitHubSettings, commit: string): Promise<boolean> {
  try {
    await call(s, `/git/refs/${refPath(s.branch)}`, { method: 'PATCH', body: { sha: commit, force: false } });
    return true;
  } catch (e) {
    // The answer may be lost although the branch moved: do not report a save that took place as failed.
    if (e instanceof GitHubError && e.kind === 'network' && (await headCommit(s)) === commit) return true;
    if ((e as { status?: number }).status === 422 && /fast.?forward/i.test((e as Error).message)) return false;
    throw e;
  }
}

export interface SaveRequest {
  dir: string;
  /** Tree of the folder when it was opened or last saved; undefined: a new folder. */
  base?: string;
  files: FileToWrite[];
  /** Sub-folders to erase (packs removed from the campaign). */
  removedDirs?: string[];
  message: string;
}

/**
 * Writes the files as one commit and gives the new tree of the folder. A
 * change elsewhere in the repository is no conflict: the commit goes on top.
 * Files of the folder that are not listed are left as they are, as on disk.
 */
export async function saveFolder(s: GitHubSettings, save: SaveRequest): Promise<string> {
  const files = await Promise.all(
    save.files.map(async (f) => {
      const bytes = typeof f.data === 'string' ? new TextEncoder().encode(f.data) : new Uint8Array(await f.data.arrayBuffer());
      return { path: `${save.dir}/${f.path}`, bytes, sha: await blobSha(bytes) };
    }),
  );
  const written = new Set(files.map((f) => f.path));
  const uploaded = new Set<string>();

  for (let attempt = 0; attempt < 3; attempt++) {
    const online = await readSnapshot(s);
    const current = online.folders.get(save.dir);
    if (save.base === undefined && (current || online.files.has(save.dir))) throw new NameTakenError(save.dir);
    if (save.base !== undefined && current !== save.base) throw new ConflictError(!current);

    const changed = files.filter((f) => online.files.get(f.path) !== f.sha);
    const erased = [...online.files.keys()].filter((p) => !written.has(p) && save.removedDirs?.some((d) => p.startsWith(`${save.dir}/${d}/`)));
    if (!changed.length && !erased.length) return current!;

    const known = new Set(online.files.values());
    // One at a time: GitHub asks not to send writes in parallel.
    for (const f of changed) {
      if (known.has(f.sha) || uploaded.has(f.sha)) continue;
      await call(s, '/git/blobs', { method: 'POST', body: { content: toBase64(f.bytes), encoding: 'base64' } });
      uploaded.add(f.sha);
    }
    const entry = (path: string, sha: string | null) => ({ path, mode: '100644', type: 'blob', sha });
    const tree = await call<{ sha: string }>(s, '/git/trees', {
      method: 'POST',
      body: { base_tree: online.root, tree: [...changed.map((f) => entry(f.path, f.sha)), ...erased.map((p) => entry(p, null))] },
    });
    // Read before the branch moves: once it has, nothing can fail any more.
    const next = (await readTree(s, tree.sha)).folders.get(save.dir)!;
    const commit = await call<{ sha: string }>(s, '/git/commits', { method: 'POST', body: { message: save.message, tree: tree.sha, parents: [online.commit] } });
    if (await moveBranch(s, commit.sha)) return next;
  }
  throw new GitHubError('other', 'Le dépôt change en ce moment même : réessaie dans un instant.');
}
