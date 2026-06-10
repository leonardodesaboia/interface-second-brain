import "server-only";
import fs from "fs/promises";
import path from "path";
import matter from "gray-matter";
import chokidar from "chokidar";

export interface VaultFile {
  path: string; // relativo ao vault, com extensão .md
  title: string;
  frontmatter: Record<string, unknown>;
  modified: number;
  size: number;
  content: string;
}

export interface NoteDetail {
  path: string;
  title: string;
  content: string;
  frontmatter: Record<string, unknown>;
  wikilinks: string[];
  backlinks: { path: string; title: string }[];
  modified: number;
}

const VAULT_PATH = process.env.VAULT_PATH ?? "";

const IGNORED_DIRS = new Set([".obsidian", ".git", ".trash", "node_modules"]);

// Regex de wikilinks: [[alvo]], [[alvo|alias]], [[alvo#heading]]
export const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;

export function extractWikilinks(content: string): string[] {
  const links: string[] = [];
  for (const m of content.matchAll(WIKILINK_RE)) {
    const target = m[1].trim();
    if (target) links.push(target);
  }
  return links;
}

// ---------- cache em memória invalidado por chokidar ----------

interface VaultCache {
  files: VaultFile[];
  byPath: Map<string, VaultFile>;
  byBasename: Map<string, VaultFile>;
  loadedAt: number;
}

const g = globalThis as unknown as {
  __vaultCache?: VaultCache | null;
  __vaultWatcher?: ReturnType<typeof chokidar.watch>;
  __vaultVersion?: number;
};

function invalidate() {
  g.__vaultCache = null;
  g.__vaultVersion = (g.__vaultVersion ?? 0) + 1;
}

export function vaultVersion(): number {
  return g.__vaultVersion ?? 0;
}

function ensureWatcher() {
  if (g.__vaultWatcher || !VAULT_PATH) return;
  g.__vaultWatcher = chokidar.watch(VAULT_PATH, {
    ignored: (p) => p.split(path.sep).some((seg) => IGNORED_DIRS.has(seg)),
    ignoreInitial: true,
    depth: 12,
  });
  g.__vaultWatcher.on("all", invalidate);
}

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    if (IGNORED_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, out);
    else if (e.isFile() && e.name.endsWith(".md")) out.push(full);
  }
  return out;
}

async function loadVault(): Promise<VaultCache> {
  ensureWatcher();
  if (g.__vaultCache) return g.__vaultCache;

  const absPaths = await walk(VAULT_PATH);
  const files: VaultFile[] = [];

  await Promise.all(
    absPaths.map(async (abs) => {
      try {
        const [raw, stat] = await Promise.all([
          fs.readFile(abs, "utf-8"),
          fs.stat(abs),
        ]);
        const parsed = matter(raw);
        const rel = path.relative(VAULT_PATH, abs);
        files.push({
          path: rel,
          title: path.basename(rel, ".md"),
          frontmatter: parsed.data ?? {},
          modified: stat.mtimeMs,
          size: stat.size,
          content: parsed.content,
        });
      } catch {
        // arquivo ilegível (encoding, permissão) — ignora
      }
    })
  );

  files.sort((a, b) => b.modified - a.modified);

  const byPath = new Map(files.map((f) => [f.path, f]));
  const byBasename = new Map<string, VaultFile>();
  for (const f of files) {
    const key = f.title.toLowerCase();
    if (!byBasename.has(key)) byBasename.set(key, f);
  }

  const cache: VaultCache = { files, byPath, byBasename, loadedAt: Date.now() };
  g.__vaultCache = cache;
  return cache;
}

// ---------- API pública (server-side) ----------

export async function vaultOk(): Promise<boolean> {
  try {
    await fs.access(VAULT_PATH);
    return true;
  } catch {
    return false;
  }
}

export async function listFiles(): Promise<Omit<VaultFile, "content">[]> {
  const { files } = await loadVault();
  return files.map(({ content: _content, ...rest }) => rest);
}

/** Resolve um slug (path relativo sem/com .md, ou basename) para um arquivo. */
export async function resolveNote(slug: string): Promise<VaultFile | null> {
  const cache = await loadVault();
  const norm = slug.replace(/\\/g, "/").replace(/^\/+/, "");
  return (
    cache.byPath.get(norm) ??
    cache.byPath.get(`${norm}.md`) ??
    cache.byBasename.get(path.basename(norm, ".md").toLowerCase()) ??
    null
  );
}

export async function readNote(slug: string): Promise<NoteDetail | null> {
  const file = await resolveNote(slug);
  if (!file) return null;
  const cache = await loadVault();

  const wikilinks = extractWikilinks(file.content);
  const myKeys = new Set([file.title.toLowerCase()]);
  const backlinks = cache.files
    .filter(
      (f) =>
        f.path !== file.path &&
        extractWikilinks(f.content).some((l) =>
          myKeys.has(path.basename(l, ".md").toLowerCase())
        )
    )
    .map((f) => ({ path: f.path, title: f.title }));

  return {
    path: file.path,
    title: file.title,
    content: matter.stringify(file.content, file.frontmatter).trimStart(),
    frontmatter: file.frontmatter,
    wikilinks,
    backlinks,
    modified: file.modified,
  };
}

/** Caminho absoluto seguro dentro do vault (bloqueia path traversal). */
export function safeAbsPath(slug: string): string {
  const rel = slug.replace(/\\/g, "/").replace(/^\/+/, "");
  const abs = path.resolve(VAULT_PATH, rel.endsWith(".md") ? rel : `${rel}.md`);
  if (!abs.startsWith(path.resolve(VAULT_PATH) + path.sep)) {
    throw new Error("Path fora do vault");
  }
  return abs;
}

export async function writeNote(slug: string, content: string): Promise<string> {
  const existing = await resolveNote(slug);
  const abs = existing
    ? path.join(VAULT_PATH, existing.path)
    : safeAbsPath(slug);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, content, "utf-8");
  invalidate();
  return path.relative(VAULT_PATH, abs);
}

export interface SearchResult {
  path: string;
  title: string;
  excerpt: string;
  score: number;
}

export async function searchVault(query: string, limit = 50): Promise<SearchResult[]> {
  const { files } = await loadVault();
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);
  if (terms.length === 0) return [];

  const results: SearchResult[] = [];
  for (const f of files) {
    const haystack = `${f.title}\n${f.content}`.toLowerCase();
    let score = 0;
    let firstIdx = -1;
    for (const t of terms) {
      let idx = haystack.indexOf(t);
      if (idx === -1) {
        score = 0;
        break;
      }
      if (firstIdx === -1) firstIdx = idx;
      while (idx !== -1) {
        score += 1;
        idx = haystack.indexOf(t, idx + t.length);
      }
      if (f.title.toLowerCase().includes(t)) score += 10;
    }
    if (score > 0) {
      const start = Math.max(0, firstIdx - 60);
      const excerpt = f.content
        .slice(start, start + 220)
        .replace(/\n+/g, " ")
        .trim();
      results.push({ path: f.path, title: f.title, excerpt, score });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function allTags(): Promise<string[]> {
  const { files } = await loadVault();
  const tags = new Set<string>();
  for (const f of files) {
    const t = f.frontmatter.tags;
    if (Array.isArray(t)) t.forEach((x) => typeof x === "string" && tags.add(x));
    else if (typeof t === "string") tags.add(t);
  }
  return [...tags].sort();
}

/** Conteúdo bruto exato do arquivo em disco (com frontmatter), byte a byte. */
export async function readRaw(slug: string): Promise<string | null> {
  const file = await resolveNote(slug);
  if (!file) return null;
  return fs.readFile(path.join(VAULT_PATH, file.path), "utf-8");
}

export async function rawFiles(): Promise<VaultFile[]> {
  const { files } = await loadVault();
  return files;
}
