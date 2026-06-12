"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import NeonButton from "@/components/ui/NeonButton";
import { AgentView } from "./types";
import { readSseStream } from "./sse";

const PERM_LABEL: Record<string, string> = {
  ler: "só leitura",
  editar: "leitura + edição",
  total: "leitura + edição + comandos",
};

export default function TaskTab({
  agent,
  onRunStateChange,
}: {
  agent: AgentView;
  onRunStateChange: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [workdir, setWorkdir] = useState(agent.workdir ?? "~");
  const [output, setOutput] = useState("");
  const [runId, setRunId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const termRef = useRef<HTMLPreElement>(null);
  const attachedRef = useRef<string | null>(null);

  useEffect(() => {
    const el = termRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [output]);

  const consume = useCallback(
    async (res: Response) => {
      setRunning(true);
      setError(null);
      try {
        await readSseStream(res, (ev) => {
          if (ev.runId) setRunId(ev.runId);
          if (ev.text) setOutput((o) => o + ev.text);
          if (ev.error) setError(ev.error);
          if (ev.done) setOutput((o) => o + `\n— fim (${ev.status}) —\n`);
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Stream interrompido");
      } finally {
        setRunning(false);
        onRunStateChange();
      }
    },
    [onRunStateChange]
  );

  // reconecta no stream se o agente já tem run ativa (ex.: voltou pra página)
  useEffect(() => {
    const activeId = agent.activeRunId;
    if (!activeId || running || attachedRef.current === activeId) return;
    attachedRef.current = activeId;
    setRunId(activeId);
    setOutput("");
    fetch(`/api/agents/runs/${activeId}?stream=1`).then((res) => {
      if (res.ok) consume(res);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent.activeRunId]);

  const execute = async () => {
    if (!prompt.trim() || running) return;
    setOutput("");
    setRunId(null);
    const res = await fetch(`/api/agents/${agent.id}/task`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, workdir }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? `Erro ${res.status}`);
      return;
    }
    onRunStateChange();
    consume(res);
  };

  const cancel = async () => {
    if (!runId) return;
    await fetch(`/api/agents/runs/${runId}`, { method: "DELETE" });
    onRunStateChange();
  };

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="O que este agente deve executar?"
        rows={3}
        disabled={running}
        className="w-full resize-none border border-[rgba(0,255,65,0.25)] bg-black/60 px-3 py-2 text-sm outline-none placeholder:text-text-dim focus:border-neon"
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-text-dim">
          workdir
          <input
            value={workdir}
            onChange={(e) => setWorkdir(e.target.value)}
            disabled={running}
            className="w-64 border border-[rgba(0,255,65,0.25)] bg-black/60 px-2 py-1 text-xs normal-case tracking-normal outline-none focus:border-neon"
          />
        </label>
        <span
          className={`border px-2 py-1 text-[10px] uppercase tracking-widest ${
            agent.permissions === "total"
              ? "border-[rgba(255,204,0,0.5)] text-warn"
              : "border-[rgba(0,255,65,0.3)] text-text-dim"
          }`}
        >
          permissão: {PERM_LABEL[agent.permissions]}
        </span>
        <div className="ml-auto flex gap-2">
          {running && (
            <NeonButton variant="alert" onClick={cancel}>
              ■ cancelar
            </NeonButton>
          )}
          <NeonButton variant="solid" onClick={execute} disabled={running || !prompt.trim()}>
            {running ? "executando…" : "▸ executar"}
          </NeonButton>
        </div>
      </div>
      {error && <p className="text-xs text-alert">✗ {error}</p>}
      <pre
        ref={termRef}
        className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap border border-[rgba(0,255,65,0.2)] bg-black/80 p-3 font-mono text-xs leading-relaxed text-[#9dffb0]"
      >
        {output || "// output da execução aparece aqui"}
      </pre>
    </div>
  );
}
