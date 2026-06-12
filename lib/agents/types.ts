export type ProviderId = "claude" | "codex";
export type AgentMode = "chat" | "task" | "both";
export type PermissionLevel = "ler" | "editar" | "total";

export interface AgentDef {
  id: string;
  name: string;
  icon: string;
  role: string;
  provider: ProviderId;
  model?: string;
  mode: AgentMode;
  systemPrompt: string;
  contextNotes: string[];
  workdir?: string;
  permissions: PermissionLevel;
  timeoutMin?: number;
  createdAt: number;
  updatedAt: number;
}

export type RunStatus = "queued" | "running" | "done" | "error" | "cancelled";

export interface AgentRun {
  id: string;
  agentId: string;
  mode: "chat" | "task";
  prompt: string;
  status: RunStatus;
  output: string;
  startedAt: number;
  finishedAt?: number;
  error?: string;
}

export type AgentRunMeta = Omit<AgentRun, "output"> & { outputChars: number };

export type TaskEvent =
  | { type: "text"; text: string }
  | { type: "tool"; text: string }
  | { type: "status"; text: string }
  | { type: "error"; text: string };

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  systemPrompt: string;
  context: string;
  history: ChatTurn[];
  message: string;
  model?: string;
  signal?: AbortSignal;
}

export interface TaskOptions {
  systemPrompt: string;
  prompt: string;
  workdir: string;
  permissions: PermissionLevel;
  model?: string;
  signal?: AbortSignal;
}

export interface AgentProvider {
  chat(opts: ChatOptions): AsyncGenerator<string>;
  task(opts: TaskOptions): AsyncGenerator<TaskEvent>;
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  available: boolean;
}
