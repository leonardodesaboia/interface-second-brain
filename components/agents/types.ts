import type { AgentDef, ProviderInfo, RunStatus } from "@/lib/agents/types";

export interface RunSummary {
  id: string;
  status: RunStatus;
  mode: "chat" | "task";
  startedAt: number;
  finishedAt?: number;
}

export interface AgentView extends AgentDef {
  status: "running" | "idle";
  activeRunId: string | null;
  lastRun: RunSummary | null;
}

export type { ProviderInfo };

export function relTime(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `${min}min atrás`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h atrás`;
  return `${Math.floor(h / 24)}d atrás`;
}

export function duration(start: number, end?: number): string {
  const s = Math.round(((end ?? Date.now()) - start) / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}min ${s % 60}s`;
}
