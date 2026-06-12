import "server-only";
import { query } from "@anthropic-ai/claude-agent-sdk";
import type {
  AgentProvider,
  ChatOptions,
  PermissionLevel,
  TaskEvent,
  TaskOptions,
} from "../types";

// Ferramentas liberadas por nível de permissão (seção 6 da spec)
const TOOLS_BY_LEVEL: Record<PermissionLevel, string[]> = {
  ler: ["Read", "Grep", "Glob"],
  editar: ["Read", "Grep", "Glob", "Edit", "Write"],
  total: ["Read", "Grep", "Glob", "Edit", "Write", "Bash"],
};

// ANTHROPIC_API_KEY vazio herdado pelo subprocess quebraria a autenticação
// por assinatura (mesmo cuidado do lib/claude.ts).
if (process.env.ANTHROPIC_API_KEY !== undefined && !process.env.ANTHROPIC_API_KEY.trim()) {
  delete process.env.ANTHROPIC_API_KEY;
}

function linkAbort(signal?: AbortSignal): AbortController {
  const ac = new AbortController();
  if (signal) {
    if (signal.aborted) ac.abort();
    else signal.addEventListener("abort", () => ac.abort(), { once: true });
  }
  return ac;
}

async function* chat(opts: ChatOptions): AsyncGenerator<string> {
  const transcript = opts.history
    .slice(-20)
    .map((t) => `${t.role === "user" ? "[USUÁRIO]" : "[AGENTE]"}: ${t.content}`)
    .join("\n\n");
  const prompt = transcript
    ? `Histórico da conversa até agora:\n\n${transcript}\n\n[USUÁRIO]: ${opts.message}\n\nResponda à última mensagem do usuário.`
    : opts.message;

  const system =
    opts.systemPrompt + (opts.context ? `\n\nContexto:\n${opts.context}` : "");

  const q = query({
    prompt,
    options: {
      systemPrompt: system,
      model: opts.model,
      maxTurns: 1,
      tools: [],
      allowedTools: [],
      includePartialMessages: true,
      abortController: linkAbort(opts.signal),
    },
  });

  for await (const msg of q) {
    if (msg.type === "stream_event") {
      const event = msg.event;
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }
    if (msg.type === "result" && msg.subtype !== "success") {
      throw new Error(
        `Claude retornou erro: ${msg.subtype}. Verifique o login do Claude Code ("claude /login").`
      );
    }
  }
}

async function* task(opts: TaskOptions): AsyncGenerator<TaskEvent> {
  const tools = TOOLS_BY_LEVEL[opts.permissions];

  const q = query({
    prompt: opts.prompt,
    options: {
      systemPrompt: opts.systemPrompt,
      model: opts.model,
      cwd: opts.workdir,
      tools,
      allowedTools: tools,
      maxTurns: 50,
      includePartialMessages: true,
      abortController: linkAbort(opts.signal),
    },
  });

  yield { type: "status", text: `claude · ${opts.permissions} · ${opts.workdir}` };

  for await (const msg of q) {
    if (msg.type === "stream_event") {
      const event = msg.event;
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield { type: "text", text: event.delta.text };
      }
      if (
        event.type === "content_block_start" &&
        event.content_block.type === "tool_use"
      ) {
        yield { type: "tool", text: event.content_block.name };
      }
    }
    if (msg.type === "result") {
      if (msg.subtype === "success") {
        yield { type: "status", text: "concluído" };
      } else {
        throw new Error(`Claude retornou erro: ${msg.subtype}`);
      }
    }
  }
}

export const claudeProvider: AgentProvider = { chat, task };
