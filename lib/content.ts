import "server-only";
import matter from "gray-matter";
import { rawFiles, readRaw, writeNote } from "./vault";
import { CONTENT_PROJECT_DIR_CANDIDATES } from "./vault-paths";
import { resolveVaultDir } from "./vault-resolve";

const CONTENT_ROOTS = CONTENT_PROJECT_DIR_CANDIDATES.map((dir) => `${dir}/`);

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
    const root = CONTENT_ROOTS.find((candidate) =>
      f.path.startsWith(candidate)
    );
    if (!root) continue;
    const rel = f.path.slice(root.length);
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
  if (!CONTENT_ROOTS.some((root) => cardPath.startsWith(root))) return false;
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

// Nome da nota no vault para cada plataforma (links do grafo)
const PLATFORM_NOTE: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
};

export async function createContentCard(
  title: string,
  status: ContentStatus,
  platform?: string
): Promise<string> {
  const safeTitle = title.replace(/[/\\:]/g, "-").trim();
  const contentRoot = `${await resolveVaultDir(CONTENT_PROJECT_DIR_CANDIDATES)}/`;
  const notePath = `${contentRoot}${STATUS_FOLDER[status]}/(C) ${safeTitle}.md`;
  const frontmatter: Record<string, unknown> = {
    type: "post",
    area: "conteudo",
    status,
  };
  if (platform) frontmatter.platform = platform;

  // o card nasce conectado ao grafo: área + plataforma como wikilinks
  const links = ["[[Conteudo Pessoal]]"];
  const platformNote = platform
    ? PLATFORM_NOTE[platform.toLowerCase()] ?? platform
    : null;
  if (platformNote) links.push(`[[${platformNote}]]`);

  const content = matter.stringify(
    `\n# ${safeTitle}\n\n${links.join(" · ")}\n`,
    frontmatter
  );
  return writeNote(notePath, content);
}
