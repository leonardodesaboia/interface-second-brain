"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import HudCard from "@/components/ui/HudCard";
import GlitchText from "@/components/ui/GlitchText";
import { useVault, encodeSlug, type VaultFileMeta } from "@/hooks/useVault";

interface SearchResult {
  path: string;
  title: string;
  excerpt: string;
  score: number;
}

type SortMode = "modified" | "name";

// ---------- árvore de arquivos ----------

interface TreeDir {
  dirs: Map<string, TreeDir>;
  files: VaultFileMeta[];
}

function buildTree(files: VaultFileMeta[]): TreeDir {
  const root: TreeDir = { dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let node = root;
    for (const part of parts.slice(0, -1)) {
      if (!node.dirs.has(part)) {
        node.dirs.set(part, { dirs: new Map(), files: [] });
      }
      node = node.dirs.get(part)!;
    }
    node.files.push(f);
  }
  return root;
}

function DirNode({
  name,
  dir,
  depth,
  sort,
}: {
  name: string;
  dir: TreeDir;
  depth: number;
  sort: SortMode;
}) {
  const [open, setOpen] = useState(depth === 0);
  const sorted = [...dir.files].sort((a, b) =>
    sort === "name" ? a.title.localeCompare(b.title) : b.modified - a.modified
  );
  return (
    <div style={{ paddingLeft: depth === 0 ? 0 : 12 }}>
      {name && (
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 py-1 text-xs uppercase tracking-wider text-neon-dim transition-colors hover:text-neon"
        >
          <span className="text-[10px]">{open ? "▼" : "▶"}</span>
          {name}
        </button>
      )}
      {(open || !name) && (
        <>
          {[...dir.dirs.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([n, d]) => (
              <DirNode key={n} name={n} dir={d} depth={depth + 1} sort={sort} />
            ))}
          {sorted.map((f) => (
            <Link
              key={f.path}
              href={`/editor/${encodeSlug(f.path)}`}
              className="block truncate py-0.5 pl-5 text-xs text-text-dim transition-colors hover:text-neon"
            >
              ▸ {f.title}
            </Link>
          ))}
        </>
      )}
    </div>
  );
}

// ---------- página ----------

function ExplorerContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { files, loading } = useVault();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState("");
  const [sort, setSort] = useState<SortMode>("modified");

  const tree = useMemo(() => buildTree(files), [files]);

  useEffect(() => {
    fetch("/api/search?tags=1")
      .then((r) => r.json())
      .then((d) => setTags(d.tags ?? []))
      .catch(() => {});
  }, []);

  // busca full-text com debounce
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((d) => setResults(d.results ?? []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
      router.replace(`/explorer?q=${encodeURIComponent(query)}`, {
        scroll: false,
      });
    }, 250);
    return () => clearTimeout(t);
  }, [query, router]);

  const tagMatches = useMemo(() => {
    if (!tagFilter.trim()) return [];
    const f = tagFilter.toLowerCase();
    return tags.filter((t) => t.toLowerCase().includes(f)).slice(0, 8);
  }, [tagFilter, tags]);

  const filesByTag = useMemo(() => {
    if (!tags.includes(tagFilter)) return null;
    return files.filter((f) => {
      const t = f.frontmatter?.tags;
      return Array.isArray(t) ? t.includes(tagFilter) : t === tagFilter;
    });
  }, [tagFilter, files, tags]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-wide">
          <GlitchText text="EXPLORER" />
        </h1>
        <p className="mt-1 text-xs uppercase tracking-[0.25em] text-text-dim">
          {files.length} notas no vault
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="> busca full-text..."
          className="hud-clip w-80 border border-[rgba(0,255,65,0.3)] bg-black/60 px-4 py-2 text-sm text-neon placeholder:text-text-dim/50 focus:border-neon focus:shadow-[0_0_14px_rgba(0,255,65,0.3)] focus:outline-none"
        />
        <div className="relative">
          <input
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder="# tag..."
            className="hud-clip w-44 border border-[rgba(0,255,65,0.3)] bg-black/60 px-4 py-2 text-sm text-neon placeholder:text-text-dim/50 focus:border-neon focus:outline-none"
          />
          {tagMatches.length > 0 && !tags.includes(tagFilter) && (
            <ul className="absolute z-20 mt-1 w-full border border-[rgba(0,255,65,0.3)] bg-black">
              {tagMatches.map((t) => (
                <li key={t}>
                  <button
                    onClick={() => setTagFilter(t)}
                    className="block w-full px-3 py-1 text-left text-xs text-text-dim hover:bg-[rgba(0,255,65,0.1)] hover:text-neon"
                  >
                    #{t}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortMode)}
          className="border border-[rgba(0,255,65,0.3)] bg-black px-3 py-2 text-xs text-neon focus:outline-none"
        >
          <option value="modified">modificação ↓</option>
          <option value="name">nome A-Z</option>
        </select>
      </div>

      {/* resultados de busca */}
      {query.trim() && (
        <HudCard title={searching ? "buscando..." : `resultados [${results?.length ?? 0}]`}>
          <ul className="space-y-3">
            {(results ?? []).map((r, i) => (
              <motion.li
                key={r.path}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
              >
                <Link href={`/editor/${encodeSlug(r.path)}`} className="group block">
                  <p className="text-sm font-bold text-neon group-hover:text-glow">
                    {r.title}
                    <span className="ml-2 text-[10px] text-text-dim">
                      score {r.score}
                    </span>
                  </p>
                  <p className="text-xs text-text-dim">{r.excerpt}…</p>
                  <p className="text-[10px] text-text-dim/50">{r.path}</p>
                </Link>
              </motion.li>
            ))}
            {results?.length === 0 && !searching && (
              <p className="text-xs text-text-dim">Nenhum resultado.</p>
            )}
          </ul>
        </HudCard>
      )}

      {/* filtro por tag */}
      {filesByTag && (
        <HudCard title={`#${tagFilter} [${filesByTag.length}]`}>
          <ul className="space-y-1">
            {filesByTag.map((f) => (
              <li key={f.path}>
                <Link
                  href={`/editor/${encodeSlug(f.path)}`}
                  className="text-xs text-text-dim hover:text-neon"
                >
                  ▸ {f.title}
                </Link>
              </li>
            ))}
          </ul>
        </HudCard>
      )}

      {/* árvore */}
      {!query.trim() && !filesByTag && (
        <HudCard title="estrutura do vault">
          {loading ? (
            <p className="animate-pulse text-xs text-text-dim">CARREGANDO...</p>
          ) : (
            <DirNode name="" dir={tree} depth={0} sort={sort} />
          )}
        </HudCard>
      )}
    </div>
  );
}

export default function ExplorerPage() {
  return (
    <Suspense fallback={null}>
      <ExplorerContent />
    </Suspense>
  );
}
