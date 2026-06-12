"use client";
import { motion } from "framer-motion";
import { AgentView, relTime } from "./types";

const STATUS_LABEL: Record<string, string> = {
  done: "ok",
  error: "erro",
  cancelled: "cancelada",
  running: "executando",
  queued: "na fila",
};

export default function AgentCard({
  agent,
  selected,
  onSelect,
}: {
  agent: AgentView;
  selected: boolean;
  onSelect: () => void;
}) {
  const running = agent.status === "running";
  return (
    <motion.button
      layout
      onClick={onSelect}
      className={`hud-clip border bg-black/60 p-4 text-left transition-all duration-150 hover:box-glow ${
        selected
          ? "border-neon shadow-[0_0_14px_rgba(0,255,65,0.35)]"
          : "border-[rgba(0,255,65,0.2)]"
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="text-xl">{agent.icon}</span>
        <span className="truncate text-sm font-bold tracking-wider text-neon">
          {agent.name}
        </span>
      </div>
      <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-text-dim">
        {agent.provider} · {agent.mode}
      </p>
      <p className="mt-2 flex items-center gap-2 text-xs">
        {running ? (
          <>
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-neon shadow-[0_0_8px_rgba(0,255,65,0.8)]" />
            <span className="text-neon">executando…</span>
          </>
        ) : (
          <>
            <span className="inline-block h-2 w-2 rounded-full bg-[rgba(0,255,65,0.3)]" />
            <span className="text-text-dim">ocioso</span>
          </>
        )}
      </p>
      <p className="mt-1 truncate text-[10px] text-text-dim">
        {agent.lastRun && !running
          ? `última run ${relTime(agent.lastRun.startedAt)} · ${STATUS_LABEL[agent.lastRun.status] ?? agent.lastRun.status}`
          : running
            ? agent.role
            : agent.mode === "chat"
              ? "abrir chat"
              : agent.role || "sem runs ainda"}
      </p>
    </motion.button>
  );
}
