import "server-only";
import path from "path";
import { rawFiles, extractWikilinks, type VaultFile } from "./vault";

export type NodeType =
  | "moc"
  | "project"
  | "decision"
  | "inbox"
  | "journal"
  | "note";

export interface GraphNode {
  id: string; // path relativo
  title: string;
  type: NodeType;
  folder: string;
  tags: string[];
  linkCount: number;
}

export interface GraphLink {
  source: string;
  target: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

function nodeType(f: VaultFile): NodeType {
  const fmType = String(f.frontmatter.type ?? "").toLowerCase();
  if (["moc", "map", "painel", "index"].includes(fmType)) return "moc";
  if (["decision", "decisao"].includes(fmType)) return "decision";
  if (["project", "projeto"].includes(fmType)) return "project";
  if (["journal", "daily", "session"].includes(fmType)) return "journal";

  const folder = f.path.split("/")[0] ?? "";
  if (f.path.includes("Maps")) return "moc";
  if (f.path.includes("Inbox")) return "inbox";
  if (folder.startsWith("01")) return "journal";
  if (folder.startsWith("03")) return "project";
  if (/decis/i.test(f.title)) return "decision";
  return "note";
}

function fileTags(f: VaultFile): string[] {
  const t = f.frontmatter.tags;
  if (Array.isArray(t)) return t.filter((x): x is string => typeof x === "string");
  if (typeof t === "string") return [t];
  return [];
}

export async function buildGraph(): Promise<GraphData> {
  const files = await rawFiles();

  const byBasename = new Map<string, string>(); // basename minúsculo -> path
  for (const f of files) {
    const key = f.title.toLowerCase();
    if (!byBasename.has(key)) byBasename.set(key, f.path);
  }
  const byPath = new Set(files.map((f) => f.path));

  const links: GraphLink[] = [];
  const linkCount = new Map<string, number>();
  const seen = new Set<string>();

  for (const f of files) {
    for (const raw of extractWikilinks(f.content)) {
      const norm = raw.replace(/\\/g, "/");
      // wikilink pode ser path completo ("03 Projects/X/Nota") ou só o basename
      const target =
        (byPath.has(`${norm}.md`) ? `${norm}.md` : undefined) ??
        byBasename.get(path.basename(norm, ".md").toLowerCase());
      if (!target || target === f.path) continue;
      const key = `${f.path}→${target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      links.push({ source: f.path, target });
      linkCount.set(f.path, (linkCount.get(f.path) ?? 0) + 1);
      linkCount.set(target, (linkCount.get(target) ?? 0) + 1);
    }
  }

  const nodes: GraphNode[] = files.map((f) => ({
    id: f.path,
    title: f.title,
    type: nodeType(f),
    folder: path.dirname(f.path) === "." ? "/" : path.dirname(f.path),
    tags: fileTags(f),
    linkCount: linkCount.get(f.path) ?? 0,
  }));

  return { nodes, links };
}

export interface OrphanNote {
  path: string;
  title: string;
  folder: string;
  modified: number;
}

/** Notas sem nenhuma conexão no grafo (nem saída, nem backlink). */
export async function orphanNotes(): Promise<OrphanNote[]> {
  const [graph, files] = await Promise.all([buildGraph(), rawFiles()]);
  const modifiedByPath = new Map(files.map((f) => [f.path, f.modified]));
  return graph.nodes
    .filter((n) => n.linkCount === 0 && !n.id.includes("Templates/"))
    .map((n) => ({
      path: n.id,
      title: n.title,
      folder: n.folder,
      modified: modifiedByPath.get(n.id) ?? 0,
    }))
    .sort((a, b) => b.modified - a.modified);
}
