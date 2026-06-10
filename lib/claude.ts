import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { readNote, searchVault } from "./vault";

const SYSTEM_PROMPT = `Você é JARVIS, o assistente pessoal de Leonardo de Saboia.
Você tem acesso ao segundo cérebro dele — um vault Obsidian com notas estratégicas, projetos e decisões.
Seja direto, objetivo e crítico quando necessário. Evite paredes de texto.
Responda sempre em português brasileiro.

Contexto atual do vault:
`;

// Sempre presentes no contexto
const CORE_NOTES = [
  "CLAUDE.md",
  "00 Notes/Maps/(C) Painel de Execucao.md",
  "00 Notes/Maps/(C) Registro de Decisoes.md",
];

const STOPWORDS = new Set([
  "o", "a", "os", "as", "um", "uma", "de", "do", "da", "dos", "das", "em",
  "no", "na", "nos", "nas", "que", "qual", "quais", "como", "para", "por",
  "com", "sem", "meu", "minha", "meus", "minhas", "e", "ou", "se", "ser",
  "estou", "esta", "sobre", "isso", "este", "essa", "voce", "você", "me",
  "qualquer", "tem", "ter", "foi", "são", "sao", "mais", "muito", "hoje",
]);

function extractKeywords(message: string): string[] {
  return [
    ...new Set(
      message
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    ),
  ].slice(0, 8);
}

const MAX_NOTE_CHARS = 6000;

export async function buildVaultContext(message: string): Promise<string> {
  const parts: string[] = [];
  const included = new Set<string>();

  for (const notePath of CORE_NOTES) {
    const note = await readNote(notePath).catch(() => null);
    if (note) {
      included.add(note.path);
      parts.push(
        `### ${note.path}\n${note.content.slice(0, MAX_NOTE_CHARS)}`
      );
    }
  }

  const keywords = extractKeywords(message);
  if (keywords.length > 0) {
    const results = await searchVault(keywords.join(" "), 10).catch(() => []);
    let added = 0;
    for (const r of results) {
      if (added >= 5 || included.has(r.path)) continue;
      const note = await readNote(r.path).catch(() => null);
      if (!note) continue;
      included.add(note.path);
      parts.push(`### ${note.path}\n${note.content.slice(0, MAX_NOTE_CHARS)}`);
      added++;
    }
  }

  return parts.join("\n\n---\n\n");
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic();
}

export async function streamChat(message: string, history: ChatTurn[]) {
  const client = getClient();
  if (!client) {
    throw new Error(
      "ANTHROPIC_API_KEY não configurada no .env.local — chat indisponível."
    );
  }
  const vaultContext = await buildVaultContext(message);

  return client.messages.stream({
    model: "claude-opus-4-8",
    max_tokens: 4096,
    system: SYSTEM_PROMPT + vaultContext,
    messages: [
      ...history.slice(-20).map((t) => ({ role: t.role, content: t.content })),
      { role: "user" as const, content: message },
    ],
  });
}
