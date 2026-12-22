/** A GitHub repository in memory, answering the calls of src/editor/github.ts. */
import { createHash } from 'node:crypto';

const hash = (data: string | Uint8Array) => createHash('sha1').update(data).digest('hex');

export class FakeGitHub {
  repo = 'moi/mes-packs';
  token = 'good';
  isPrivate = true;
  blobs = new Map<string, Buffer>();
  /** Tree → path → blob, whole repository. */
  trees = new Map<string, Map<string, string>>();
  commits = new Map<string, { tree: string; parents: string[]; message: string }>();
  head = '';
  calls: string[] = [];
  /** Called before each request: simulates a change made elsewhere, or throws to simulate a cut. */
  before?: (method: string, path: string) => void;
  /** Called after each request was carried out: throws to simulate a lost answer. */
  after?: (method: string, path: string) => void;

  constructor(files: Record<string, string> = { 'README.md': 'Mes packs' }) {
    this.push(files);
  }

  blob(data: Buffer): string {
    const sha = hash(Buffer.concat([Buffer.from(`blob ${data.length}\0`), data]));
    this.blobs.set(sha, data);
    return sha;
  }

  private tree(files: Map<string, string>): string {
    const sha = hash(JSON.stringify([...files].sort()));
    this.trees.set(sha, files);
    return sha;
  }

  private commit(tree: string, parents: string[], message: string): string {
    const sha = hash(JSON.stringify([tree, parents, message]));
    this.commits.set(sha, { tree, parents, message });
    return sha;
  }

  files(): Map<string, string> {
    return this.head ? this.trees.get(this.commits.get(this.head)!.tree)! : new Map();
  }

  text(path: string): string | undefined {
    const sha = this.files().get(path);
    return sha && this.blobs.get(sha)!.toString('utf8');
  }

  /** A commit made from another computer; null deletes a file. */
  push(changes: Record<string, string | null>): void {
    const files = new Map(this.files());
    for (const [path, text] of Object.entries(changes)) text === null ? files.delete(path) : files.set(path, this.blob(Buffer.from(text)));
    this.head = this.commit(this.tree(files), this.head ? [this.head] : [], 'ailleurs');
  }

  handle(method: string, url: string, headers: Headers, body?: string): { status: number; body: Buffer | object } {
    const path = url.replace('https://api.github.com', '');
    this.calls.push(`${method} ${path}`);
    this.before?.(method, path);
    const answer = this.answer(method, path, headers, body ? JSON.parse(body) : undefined);
    this.after?.(method, path);
    return answer;
  }

  private answer(method: string, path: string, headers: Headers, body: any): { status: number; body: Buffer | object } {
    const ok = (b: Buffer | object, status = 200) => ({ status, body: b });
    if (headers.get('authorization') !== `Bearer ${this.token}`) return ok({ message: 'Bad credentials' }, 401);
    const base = `/repos/${this.repo}`;
    if (!path.startsWith(base)) return ok({ message: 'Not Found' }, 404);
    const route = `${method} ${path.slice(base.length)}`;
    if (route === 'GET ') return ok({ full_name: this.repo, default_branch: 'main', private: this.isPrivate });
    if (!this.head) return ok({ message: 'Git Repository is empty.' }, 409);
    if (route === 'GET /git/ref/heads/main') return ok({ object: { sha: this.head } });
    let m: RegExpExecArray | null;
    if ((m = /^GET \/git\/commits\/(\w+)$/.exec(route))) return ok({ tree: { sha: this.commits.get(m[1])!.tree } });
    if ((m = /^GET \/git\/trees\/(\w+)\?recursive=1$/.exec(route))) {
      const files = [...this.trees.get(m[1])!];
      const dirs = new Set(files.flatMap(([p]) => p.split('/').slice(0, -1).map((_, i, all) => all.slice(0, i + 1).join('/'))));
      const folder = (d: string) => ({ path: d, type: 'tree', sha: hash(JSON.stringify(files.filter(([p]) => p.startsWith(`${d}/`)).sort())) });
      return ok({ truncated: false, tree: [...[...dirs].map(folder), ...files.map(([p, sha]) => ({ path: p, type: 'blob', sha }))] });
    }
    if ((m = /^GET \/git\/blobs\/(\w+)$/.exec(route))) return ok(this.blobs.get(m[1])!);
    if (route === 'POST /git/blobs') return ok({ sha: this.blob(Buffer.from(body.content, 'base64')) }, 201);
    if (route === 'POST /git/trees') {
      const files = new Map(this.trees.get(body.base_tree)!);
      for (const e of body.tree) {
        if (e.sha === null) files.delete(e.path);
        else if (this.blobs.has(e.sha)) files.set(e.path, e.sha);
        else return ok({ message: `tree.sha ${e.sha} is not a valid blob` }, 422);
      }
      return ok({ sha: this.tree(files) }, 201);
    }
    if (route === 'POST /git/commits') return ok({ sha: this.commit(body.tree, body.parents, body.message) }, 201);
    if (route === 'PATCH /git/refs/heads/main') {
      if (!body.force && this.commits.get(body.sha)!.parents[0] !== this.head) return ok({ message: 'Update is not a fast forward' }, 422);
      this.head = body.sha;
      return ok({ object: { sha: this.head } });
    }
    return ok({ message: 'Not Found' }, 404);
  }

  /** To put in place of the global fetch. */
  fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    if (!url.startsWith('https://api.github.com')) throw new Error(`Unexpected request: ${url}`);
    const { status, body } = this.handle(init.method ?? 'GET', url, new Headers(init.headers), init.body as string | undefined);
    return new Response(Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body), { status });
  };
}
