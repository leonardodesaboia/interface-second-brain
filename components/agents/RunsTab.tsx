"use client";
import { useCallback, useEffect, useState } from "react";
import NeonButton from "@/components/ui/NeonButton";
import type { AgentRun, AgentRunMeta } from "@/lib/agents/types";
import { AgentView, duration, relTime } from "./types";

const STATUS_COLOR: Record<string, string> = {
  done: "text-neon",
  running: "text-neon animate-pulse",
  error: "text-alert",
  cancelled: "text-warn",
  queued: "text-text-dim",
};

const STATUS_LABEL: Record<string, string> = {
  done: "concluída",
  running: "executando",
  error: "erro",
  cancelled: "cancelada",
  queued: "na fila",
};

export default function RunsTab({ agent }: { agent: AgentView }) {
  const [runs, setRuns] = useState<AgentRunMeta[]>([]);
  const [selected, setSelected] = useState<AgentRun | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(() => {
    fetch(`/api/agents/${agent.id}/runs`)
      .then((r) => r.json())
      .then((d) => setRuns(d.runs ?? []))
      .catch(() => {});
  }, [agent.id]);

  useEffect(() => {
    refresh();
  }, [refresh, agent.activeRunId]);

  const openRun = useCallback((runId: string) => {
    setLoading(true);
    fetch(`/api/agents/runs/${runId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.run) setSelected(data.run);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // enquanto a run selecionada roda, repuxa o detalhe a cada 2s
  useEffect(() => {
    if (selected?.status !== "running" || !selected.id) return;
    const id = selected.id;
    const t = setInterval(() => openRun(id), 2000);
    return () => clearInterval(t);
  }, [selected?.id, selected?.status, openRun]);

  const cancel = async (runId: string) => {
    await fetch(`/api/agents/runs/${runId}`, { method: "DELETE" });
    refresh();
    openRun(runId);
  };

  return (
    <div className="flex h-full min-h-0">
      <div className="w-72 shrink-0 overflow-y-auto border-r border-[rgba(0,255,65,0.2)]">
        {runs.length === 0 && (
          <p className="p-4 text-xs text-text-dim">Nenhuma run ainda.</p>
        )}
        {runs.map((run) => (
          <button
            key={run.id}
            onClick={() => openRun(run.id)}
            className={`block w-full border-b border-[rgba(0,255,65,0.1)] px-3 py-2 text-left text-xs transition-colors hover:bg-[rgba(0,255,65,0.05)] ${
              selected?.id === run.id ? "bg-[rgba(0,255,65,0.08)]" : ""
            }`}
          >
            <span className={STATUS_COLOR[run.status] ?? ""}>
              ● {STATUS_LABEL[run.status] ?? run.status}
            </span>
            <span className="ml-2 text-text-dim">
              {run.mode} · {relTime(run.startedAt)} ·{" "}
              {duration(run.startedAt, run.finishedAt)}
            </span>
            <p className="mt-1 truncate text-text-dim">{run.prompt}</p>
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-3">
        {selected ? (
          <>
            <div className="mb-2 flex items-center gap-3 text-xs">
              <span className={STATUS_COLOR[selected.status] ?? ""}>
                ● {STATUS_LABEL[selected.status] ?? selected.status}
              </span>
              <span className="text-text-dim">
                {duration(selected.startedAt, selected.finishedAt)}
              </span>
              {selected.error && <span className="text-alert">✗ {selected.error}</span>}
              {selected.status === "running" && (
                <NeonButton variant="alert" className="ml-auto" onClick={() => cancel(selected.id)}>
                  ■ cancelar
                </NeonButton>
              )}
            </div>
            <pre className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap border border-[rgba(0,255,65,0.2)] bg-black/80 p-3 font-mono text-xs leading-relaxed text-[#9dffb0]">
              {selected.output || (loading ? "carregando…" : "(sem output)")}
            </pre>
          </>
        ) : (
          <p className="p-4 text-xs text-text-dim">
            Selecione uma run para ver o output completo.
          </p>
        )}
      </div>
    </div>
  );
}
