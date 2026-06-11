import "server-only";
import fs from "fs/promises";
import os from "os";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { readNote, searchVault } from "./vault";
import { jarvisMcpServer, JARVIS_TOOL_NAMES } from "./jarvis-tools";

const SYSTEM_PROMPT = `Você é JARVIS, o assistente pessoal de Leonardo de Saboia.
Você tem acesso ao segundo cérebro dele — um vault Obsidian com notas estratégicas, projetos e decisões — e à agenda dele no Google Calendar.

Você tem ferramentas para AGIR, não só conversar:
- listar_eventos / criar_evento: consultar e marcar compromissos na agenda real.
- buscar_notas / ler_nota: pesquisar e ler notas do vault além do contexto abaixo.
- adicionar_tarefa: anotar tarefas no Painel de Execução.
Use-as sempre que o pedido envolver agenda, tarefas ou informações que não estejam no contexto. Para criar eventos, confirme com o usuário apenas se título ou horário estiverem ambíguos; caso contrário, crie direto e informe o resultado.

Seja direto, objetivo e crítico quando necessário. Evite paredes de texto.
Responda sempre em português brasileiro.
`;

function todayLine(): string {
  return `\nHoje é ${new Date().toLocaleString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  })} (America/Fortaleza).\n\nContexto atual do vault:\n`;
}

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

// Um ANTHROPIC_API_KEY vazio no .env.local seria herdado pelo processo do
// Claude Code e atrapalharia a autenticação por assinatura — remove se vazio.
if (process.env.ANTHROPIC_API_KEY !== undefined && !process.env.ANTHROPIC_API_KEY.trim()) {
  delete process.env.ANTHROPIC_API_KEY;
}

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

// ---------- detecção do modo de autenticação ----------

export type ChatMode = "api" | "subscription" | null;

export async function chatMode(): Promise<ChatMode> {
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "api";
  // Assinatura: login do Claude Code nesta máquina (credenciais em ~/.claude)
  try {
    await fs.access(path.join(os.homedir(), ".claude", ".credentials.json"));
    return "subscription";
  } catch {
    return null;
  }
}

// ---------- streaming unificado (gera chunks de texto) ----------

/** Modo API: @anthropic-ai/sdk direto (pago por token). */
async function* streamViaApi(
  message: string,
  history: ChatTurn[],
  system: string
): AsyncGenerator<string> {
  const client = new Anthropic();
  const stream = client.messages.stream({
    model: "claude-opus-4-8",
    max_tokens: 4096,
    system,
    messages: [
      ...history.slice(-20).map((t) => ({ role: t.role, content: t.content })),
      { role: "user" as const, content: message },
    ],
  });
  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}

/** Modo assinatura: Claude Agent SDK usando o login do Claude Code (Pro/Max). */
async function* streamViaSubscription(
  message: string,
  history: ChatTurn[],
  system: string
): AsyncGenerator<string> {
  // A API da assinatura é stateless por chamada — o histórico vai no prompt.
  const transcript = history
    .slice(-20)
    .map((t) => `${t.role === "user" ? "[USUÁRIO]" : "[JARVIS]"}: ${t.content}`)
    .join("\n\n");
  const prompt = transcript
    ? `Histórico da conversa até agora:\n\n${transcript}\n\n[USUÁRIO]: ${message}\n\nResponda à última mensagem do usuário.`
    : message;

  const q = query({
    prompt,
    options: {
      systemPrompt: system,
      maxTurns: 8,
      mcpServers: { jarvis: jarvisMcpServer },
      allowedTools: JARVIS_TOOL_NAMES,
      includePartialMessages: true,
    },
  });

  for await (const msg of q) {
    if (msg.type === "stream_event") {
      const event = msg.event;
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        yield event.delta.text;
      }
    }
    if (msg.type === "result" && msg.subtype !== "success") {
      throw new Error(
        `Claude (assinatura) retornou erro: ${msg.subtype}. Verifique o login do Claude Code ("claude /login").`
      );
    }
  }
}

export async function streamChatText(
  message: string,
  history: ChatTurn[]
): Promise<AsyncGenerator<string>> {
  const mode = await chatMode();
  if (!mode) {
    throw new Error(
      "Nenhuma autenticação do Claude encontrada. Faça login no Claude Code (rode `claude` no terminal e use /login) para usar sua assinatura, ou defina ANTHROPIC_API_KEY no .env.local."
    );
  }
  const system = SYSTEM_PROMPT + todayLine() + (await buildVaultContext(message));
  return mode === "api"
    ? streamViaApi(message, history, system)
    : streamViaSubscription(message, history, system);
}

/**
 * Completion simples (não-streaming, sem tools) — usado para gerações
 * pontuais como a revisão semanal. Usa a mesma autenticação do chat.
 */
export async function completeText(
  prompt: string,
  system: string
): Promise<string> {
  const mode = await chatMode();
  if (!mode) {
    throw new Error(
      "Nenhuma autenticação do Claude encontrada (assinatura ou ANTHROPIC_API_KEY)."
    );
  }

  if (mode === "api") {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 4096,
      system,
      messages: [{ role: "user", content: prompt }],
    });
    return res.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
  }

  const q = query({
    prompt,
    options: { systemPrompt: system, maxTurns: 1, allowedTools: [] },
  });
  let out = "";
  for await (const msg of q) {
    if (msg.type === "result") {
      if (msg.subtype === "success") {
        out = msg.result;
      } else {
        throw new Error(`Claude (assinatura) retornou erro: ${msg.subtype}.`);
      }
    }
  }
  return out;
}
