import "server-only";
import { buildGraph } from "./graph";
import { readNote, readRaw, resolveNote, writeNote } from "./vault";
import { completeText } from "./claude";

const SUGGEST_SYSTEM = `Você sugere conexões para notas órfãs num vault Obsidian.
Receberá o conteúdo de uma nota sem nenhum link e uma lista de títulos de notas candidatas.
Escolha de 2 a 3 títulos EXATAMENTE como aparecem na lista — os mais relevantes ao conteúdo da nota.
Responda APENAS com um array JSON de strings (ex.: ["AllSet","Instagram"]). Sem explicação, sem markdown.
Se nenhum candidato fizer sentido, responda [].`;

/** Sugere 2-3 wikilinks para uma nota órfã, escolhidos entre notas existentes. */
export async function suggestLinks(
  slug: string
): Promise<{ path: string; suggestions: string[] }> {
  const note = await readNote(slug);
  if (!note) throw new Error(`Nota não encontrada: ${slug}`);

  // candidatas: notas já conectadas, das mais centrais para as menos
  const { nodes } = await buildGraph();
  const candidates = nodes
    .filter((n) => n.id !== note.path && n.linkCount > 0)
    .sort((a, b) => b.linkCount - a.linkCount)
    .slice(0, 200)
    .map((n) => n.title);

  const prompt = `Nota órfã: "${note.title}" (${note.path})

Conteúdo:
${note.content.slice(0, 4000)}

Candidatas:
${candidates.join("\n")}`;

  const out = await completeText(prompt, SUGGEST_SYSTEM);
  const m = out.match(/\[[\s\S]*?\]/);
  let parsed: unknown;
  try {
    parsed = m ? JSON.parse(m[0]) : [];
  } catch {
    parsed = [];
  }
  const titles = new Set(candidates);
  const suggestions = (Array.isArray(parsed) ? parsed : [])
    .filter((t): t is string => typeof t === "string" && titles.has(t))
    .slice(0, 3);

  return { path: note.path, suggestions };
}

/**
 * Aplica wikilinks aprovados a uma nota, anexando uma linha "Relacionados"
 * ao final — sem reescrever o corpo existente.
 */
export async function applyLinks(
  slug: string,
  links: string[]
): Promise<string> {
  const note = await resolveNote(slug);
  if (!note) throw new Error(`Nota não encontrada: ${slug}`);
  const raw = await readRaw(note.path);
  if (raw === null) throw new Error(`Nota não encontrada: ${slug}`);

  const valid: string[] = [];
  for (const l of links) {
    const title = l.replace(/[[\]]/g, "").trim();
    if (!title || valid.includes(title)) continue;
    if (await resolveNote(title)) valid.push(title);
  }
  if (valid.length === 0) {
    throw new Error("Nenhum dos links aponta para uma nota existente");
  }

  const line = `Relacionados: ${valid.map((t) => `[[${t}]]`).join(" · ")}`;
  return writeNote(note.path, `${raw.trimEnd()}\n\n${line}\n`);
}
