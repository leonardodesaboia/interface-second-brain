import "server-only";
import { spawn } from "node:child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import type {
  AgentProvider,
  PermissionLevel,
  TaskEvent,
  TaskOptions,
  ChatOptions,
} from "../types";

const SANDBOX_BY_LEVEL: Record<PermissionLevel, string> = {
  ler: "read-only",
  editar: "workspace-write",
  total: "danger-full-access",
};

interface SpawnOpts {
  args: string[];
  cwd: string;
  signal?: AbortSignal;
}

/** Roda `codex <args>` streamando stdout+stderr em chunks. */
async function* runCodex(opts: SpawnOpts): AsyncGenerator<{ chunk?: string; code?: number }> {
  const child = spawn("codex", opts.args, {
    cwd: opts.cwd,
    env: { ...process.env, NO_COLOR: "1", TERM: "dumb" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const onAbort = () => child.kill("SIGTERM");
  opts.signal?.addEventListener("abort", onAbort, { once: true });

  const queue: string[] = [];
  let notify: (() => void) | null = null;
  let exitCode: number | null = null;
  let spawnError: Error | null = null;

  const push = (s: string) => {
    queue.push(s);
    notify?.();
  };
  child.stdout.on("data", (d: Buffer) => push(d.toString("utf-8")));
  child.stderr.on("data", (d: Buffer) => push(d.toString("utf-8")));
  child.on("error", (e) => {
    spawnError = e;
    notify?.();
  });
  child.on("close", (code) => {
    exitCode = code ?? -1;
    notify?.();
  });

  try {
    for (;;) {
      while (queue.length > 0) yield { chunk: queue.shift()! };
      if (spawnError) throw new Error(`Falha ao executar codex: ${(spawnError as Error).message}`);
      if (exitCode !== null) {
        yield { code: exitCode };
        return;
      }
      await new Promise<void>((resolve) => {
        notify = resolve;
      });
      notify = null;
    }
  } finally {
    opts.signal?.removeEventListener("abort", onAbort);
    if (exitCode === null) child.kill("SIGTERM");
  }
}

async function* task(opts: TaskOptions): AsyncGenerator<TaskEvent> {
  const sandbox = SANDBOX_BY_LEVEL[opts.permissions];
  const prompt = `${opts.systemPrompt}\n\n---\n\nTarefa:\n${opts.prompt}`;
  const args = ["exec", "--sandbox", sandbox, "--skip-git-repo-check", prompt];

  yield { type: "status", text: `codex · --sandbox ${sandbox} · ${opts.workdir}` };

  for await (const ev of runCodex({ args, cwd: opts.workdir, signal: opts.signal })) {
    if (ev.chunk) yield { type: "text", text: ev.chunk };
    if (ev.code !== undefined) {
      if (ev.code === 0) yield { type: "status", text: "concluído" };
      else if (opts.signal?.aborted) yield { type: "status", text: "cancelado" };
      else throw new Error(`codex saiu com código ${ev.code}`);
    }
  }
}

async function* chat(opts: ChatOptions): AsyncGenerator<string> {
  const transcript = opts.history
    .slice(-20)
    .map((t) => `${t.role === "user" ? "[USUÁRIO]" : "[AGENTE]"}: ${t.content}`)
    .join("\n\n");

  const prompt = [
    opts.systemPrompt,
    opts.context ? `Contexto:\n${opts.context}` : "",
    transcript ? `Histórico da conversa até agora:\n\n${transcript}` : "",
    `[USUÁRIO]: ${opts.message}`,
    "Responda à última mensagem do usuário. Escreva apenas a resposta final.",
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  // codex exec mistura logs no stdout; a resposta limpa sai via --output-last-message
  const outFile = path.join(
    os.tmpdir(),
    `codex-chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.txt`
  );
  const args = [
    "exec",
    "--sandbox",
    "read-only",
    "--skip-git-repo-check",
    "--output-last-message",
    outFile,
    prompt,
  ];

  try {
    for await (const ev of runCodex({ args, cwd: os.homedir(), signal: opts.signal })) {
      if (ev.code !== undefined && ev.code !== 0 && !opts.signal?.aborted) {
        throw new Error(`codex saiu com código ${ev.code}`);
      }
    }
    const answer = await fs.readFile(outFile, "utf-8").catch(() => "");
    if (!answer.trim()) throw new Error("codex não retornou resposta");
    yield answer.trim();
  } finally {
    fs.unlink(outFile).catch(() => {});
  }
}

export const codexProvider: AgentProvider = { chat, task };
