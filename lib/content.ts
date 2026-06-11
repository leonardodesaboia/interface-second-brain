import "server-only";
import matter from "gray-matter";
import { rawFiles, readRaw, writeNote } from "./vault";

const CONTENT_ROOT = "03 Projects/Conteúdo Pessoal/";

export const CONTENT_STATUSES = [
  "ideia",
  "rascunho",
  "gravado",
  "publicado",
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export interface ContentCard {
  path: string;
  title: string;
  status: ContentStatus;
  platform: string | null;
  date: string | null;
  permalink: string | null;
  modified: number;
}

function isStatus(v: unknown): v is ContentStatus {
  return typeof v === "string" && (CONTENT_STATUSES as readonly string[]).includes(v);
}

/** Status inferido pela pasta, para notas antigas sem frontmatter `status`. */
function folderStatus(relToRoot: string): ContentStatus | null {
  if (relToRoot.startsWith("00 Ideias/")) return "ideia";
  if (relToRoot.startsWith("01 Drafts/")) {
    return relToRoot.includes("/Bruto/") ? null : "rascunho";
  }
  if (relToRoot.startsWith("02 Publicados/")) return "publicado";
  return null;
}

export async function listContentCards(): Promise<ContentCard[]> {
  const files = await rawFiles();
  const cards: ContentCard[] = [];

  for (const f of files) {
    if (!f.path.startsWith(CONTENT_ROOT)) continue;
    const rel = f.path.slice(CONTENT_ROOT.length);
    const fm = f.frontmatter;
    const status = isStatus(fm.status) ? fm.status : folderStatus(rel);
    if (!status) continue;

    cards.push({
      path: f.path,
      title: f.title.replace(/^\(C\)\s*/, ""),
      status,
      platform: typeof fm.platform === "string" ? fm.platform : null,
      date:
        fm.date instanceof Date
          ? fm.date.toISOString().slice(0, 10)
          : typeof fm.date === "string"
            ? fm.date
            : null,
      permalink: typeof fm.permalink === "string" ? fm.permalink : null,
      modified: f.modified,
    });
  }

  return cards.sort((a, b) => b.modified - a.modified);
}

export async function updateContentCard(
  cardPath: string,
  fields: { status?: ContentStatus; permalink?: string }
): Promise<boolean> {
  if (!cardPath.startsWith(CONTENT_ROOT)) return false;
  const raw = await readRaw(cardPath);
  if (raw === null) return false;

  const parsed = matter(raw);
  if (fields.status) {
    parsed.data.status = fields.status;
    if (fields.status === "publicado" && !parsed.data.date) {
      parsed.data.date = new Date().toLocaleDateString("en-CA", {
        timeZone: "America/Fortaleza",
      });
    }
  }
  if (fields.permalink !== undefined) parsed.data.permalink = fields.permalink;

  await writeNote(cardPath, matter.stringify(parsed.content, parsed.data));
  return true;
}

const STATUS_FOLDER: Record<ContentStatus, string> = {
  ideia: "00 Ideias",
  rascunho: "01 Drafts/Posts",
  gravado: "01 Drafts/Posts",
  publicado: "02 Publicados",
};

export async function createContentCard(
  title: string,
  status: ContentStatus,
  platform?: string
): Promise<string> {
  const safeTitle = title.replace(/[/\\:]/g, "-").trim();
  const notePath = `${CONTENT_ROOT}${STATUS_FOLDER[status]}/(C) ${safeTitle}.md`;
  const frontmatter: Record<string, unknown> = {
    type: "post",
    area: "conteudo",
    status,
  };
  if (platform) frontmatter.platform = platform;

  const content = matter.stringify(`\n# ${safeTitle}\n`, frontmatter);
  return writeNote(notePath, content);
}
