import "server-only";
import { readNote } from "@/lib/vault";
import { withObsidianStyle } from "@/lib/obsidian-style";
import type { AgentDef, AgentRun, ChatTurn, RunStatus } from "./types";
import { newRunId, readRun, resolveWorkdir, saveRun } from "./store";
import { providers } from "./providers";

const DEFAULT_TIMEOUT_MIN = 10;
const MAX_NOTE_CHARS = 6000;

type Listener = (chunk: string) => void;
type EndListener = (run: AgentRun) => void;

interface ActiveRun {
  run: AgentRun;
  abort: AbortController;
  listeners: Set<Listener>;
  endListeners: Set<EndListener>;
  saveTimer: NodeJS.Timeout | null;
}

// Registry global sobrevive ao hot-reload do dev server
const g = globalThis as unknown as { __agentRuns?: Map<string, ActiveRun> };
const active = (g.__agentRuns ??= new Map<string, ActiveRun>());

export async function buildAgentContext(agent: AgentDef): Promise<string> {
  const parts: string[] = [];
  for (const notePath of agent.contextNotes) {
    const note = await readNote(notePath).catch(() => null);
    if (note) parts.push(`### ${note.path}\n${note.content.slice(0, MAX_NOTE_CHARS)}`);
  }
  return parts.join("\n\n---\n\n");
}

function scheduleSave(entry: ActiveRun) {
  if (entry.saveTimer) return;
  entry.saveTimer = setTimeout(() => {
    entry.saveTimer = null;
    saveRun(entry.run).catch(() => {});
  }, 1000);
}

function append(entry: ActiveRun, chunk: string) {
  entry.run.output += chunk;
  for (const l of entry.listeners) l(chunk);
  scheduleSave(entry);
}

async function finish(entry: ActiveRun, status: RunStatus, error?: string) {
  entry.run.status = status;
  entry.run.finishedAt = Date.now();
  if (error) entry.run.error = error;
  if (entry.saveTimer) {
    clearTimeout(entry.saveTimer);
    entry.saveTimer = null;
  }
  await saveRun(entry.run).catch(() => {});
  for (const l of entry.endListeners) l(entry.run);
  active.delete(entry.run.id);
}

export interface StartChatInput {
  mode: "chat";
  message: string;
  history: ChatTurn[];
}

export interface StartTaskInput {
  mode: "task";
  prompt: string;
  workdir?: string;
}

export async function startRun(
  agent: AgentDef,
  input: StartChatInput | StartTaskInput
): Promise<AgentRun> {
  const provider = providers[agent.provider];
  if (!provider) throw new Error(`Provedor desconhecido: ${agent.provider}`);

  // valida antes de criar a run, para erro de workdir voltar como 400
  let workdir = "";
  if (input.mode === "task") {
    if (agent.mode === "chat") throw new Error("Este agente é só de chat");
    workdir = await resolveWorkdir(input.workdir || agent.workdir || "~");
  } else if (agent.mode === "task") {
    throw new Error("Este agente é só de task");
  }

  const run: AgentRun = {
    id: newRunId(agent.id),
    agentId: agent.id,
    mode: input.mode,
    prompt: input.mode === "chat" ? input.message : input.prompt,
    status: "running",
    output: "",
    startedAt: Date.now(),
  };

  const entry: ActiveRun = {
    run,
    abort: new AbortController(),
    listeners: new Set(),
    endListeners: new Set(),
    saveTimer: null,
  };
  active.set(run.id, entry);
  await saveRun(run);

  const timeoutMs = (agent.timeoutMin ?? DEFAULT_TIMEOUT_MIN) * 60_000;
  const timeout =
    input.mode === "task"
      ? setTimeout(() => entry.abort.abort(new Error("timeout")), timeoutMs)
      : null;

  (async () => {
    try {
      if (input.mode === "chat") {
        const context = await buildAgentContext(agent);
        const stream = provider.chat({
          systemPrompt: withObsidianStyle(agent.systemPrompt),
          context,
          history: input.history,
          message: input.message,
          model: agent.model,
          signal: entry.abort.signal,
        });
        for await (const text of stream) append(entry, text);
      } else {
        const stream = provider.task({
          systemPrompt: withObsidianStyle(agent.systemPrompt),
          prompt: input.prompt,
          workdir,
          permissions: agent.permissions,
          model: agent.model,
          signal: entry.abort.signal,
        });
        for await (const ev of stream) {
          if (ev.type === "text") append(entry, ev.text);
          else if (ev.type === "tool") append(entry, `\n▸ ${ev.text}\n`);
          else append(entry, `\n· ${ev.text}\n`);
        }
      }
      await finish(entry, entry.abort.signal.aborted ? "cancelled" : "done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (entry.abort.signal.aborted) {
        const timedOut = entry.abort.signal.reason instanceof Error &&
          entry.abort.signal.reason.message === "timeout";
        await finish(
          entry,
          timedOut ? "error" : "cancelled",
          timedOut ? `Timeout de ${timeoutMs / 60_000} min atingido` : undefined
        );
      } else {
        append(entry, `\n✗ ${msg}\n`);
        await finish(entry, "error", msg);
      }
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  })();

  return run;
}

export function getActiveRun(runId: string): AgentRun | null {
  return active.get(runId)?.run ?? null;
}

export function activeRunByAgent(agentId: string): AgentRun | null {
  for (const entry of active.values()) {
    if (entry.run.agentId === agentId) return entry.run;
  }
  return null;
}

/**
 * Inscreve no stream de uma run. Entrega o output já acumulado (a partir de
 * `fromChar`) e depois os chunks ao vivo. Retorna função de unsubscribe.
 */
export function subscribeRun(
  runId: string,
  fromChar: number,
  onChunk: Listener,
  onEnd: EndListener
): (() => void) | null {
  const entry = active.get(runId);
  if (!entry) return null;
  const backlog = entry.run.output.slice(fromChar);
  if (backlog) onChunk(backlog);
  entry.listeners.add(onChunk);
  entry.endListeners.add(onEnd);
  return () => {
    entry.listeners.delete(onChunk);
    entry.endListeners.delete(onEnd);
  };
}

/**
 * Espera uma run terminar (até timeoutMs). Retorna o estado atual da run —
 * possivelmente ainda "running" se o tempo estourar.
 */
export async function waitForRun(runId: string, timeoutMs: number): Promise<AgentRun | null> {
  const entry = active.get(runId);
  if (!entry) return readRun(runId);
  return new Promise((resolve) => {
    let unsub: (() => void) | null = null;
    const timer = setTimeout(() => {
      unsub?.();
      resolve(entry.run);
    }, timeoutMs);
    unsub = subscribeRun(
      runId,
      entry.run.output.length,
      () => {},
      (run) => {
        clearTimeout(timer);
        resolve(run);
      }
    );
    if (!unsub) {
      clearTimeout(timer);
      resolve(entry.run);
    }
  });
}

export async function cancelRun(runId: string): Promise<boolean> {
  const entry = active.get(runId);
  if (entry) {
    entry.abort.abort();
    return true;
  }
  // run órfã (servidor reiniciou no meio): marca como cancelada no disco
  const run = await readRun(runId);
  if (run && (run.status === "running" || run.status === "queued")) {
    run.status = "cancelled";
    run.finishedAt = Date.now();
    await saveRun(run);
    return true;
  }
  return false;
}
