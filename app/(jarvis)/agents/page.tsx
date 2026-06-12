"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import GlitchText from "@/components/ui/GlitchText";
import NeonButton from "@/components/ui/NeonButton";
import AgentCard from "@/components/agents/AgentCard";
import ChatTab from "@/components/agents/ChatTab";
import TaskTab from "@/components/agents/TaskTab";
import RunsTab from "@/components/agents/RunsTab";
import ConfigForm from "@/components/agents/ConfigForm";
import { AgentView, ProviderInfo } from "@/components/agents/types";

type Tab = "chat" | "task" | "runs" | "config";

export default function AgentsPage() {
  const [agents, setAgents] = useState<AgentView[]>([]);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("chat");
  const [creating, setCreating] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((data) => {
        const list: AgentView[] = data.agents ?? [];
        setAgents(list);
        setProviders(data.providers ?? []);
        setLoaded(true);
        setSelectedId((prev) => prev ?? list[0]?.id ?? null);
      })
      .catch(() => {
        // servidor fora — tenta de novo no próximo poll
      });
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const selected = useMemo(
    () => agents.find((a) => a.id === selectedId) ?? null,
    [agents, selectedId]
  );

  const selectAgent = (agent: AgentView) => {
    setCreating(false);
    setSelectedId(agent.id);
    setTab(agent.mode === "task" ? "task" : "chat");
  };

  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "chat", label: "CHAT", show: selected?.mode !== "task" },
    { id: "task", label: "TASK", show: selected?.mode !== "chat" },
    { id: "runs", label: "RUNS", show: true },
    { id: "config", label: "CONFIG", show: true },
  ];

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col gap-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">
            <GlitchText text="AGENTS" />
          </h1>
          <p className="text-[10px] uppercase tracking-[0.25em] text-text-dim">
            central de agentes // orquestração manual
          </p>
        </div>
        <NeonButton
          onClick={() => {
            setCreating(true);
            setTab("config");
          }}
        >
          + novo agente
        </NeonButton>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {agents.map((agent) => (
          <AgentCard
            key={agent.id}
            agent={agent}
            selected={!creating && agent.id === selectedId}
            onSelect={() => selectAgent(agent)}
          />
        ))}
        {loaded && agents.length === 0 && (
          <p className="col-span-full text-xs text-text-dim">
            Nenhum agente configurado — crie o primeiro.
          </p>
        )}
      </div>

      <section className="hud-clip flex min-h-0 flex-1 flex-col border border-[rgba(0,255,65,0.25)] bg-black/60">
        <div className="flex items-center border-b border-[rgba(0,255,65,0.2)]">
          {creating ? (
            <span className="px-4 py-2 text-xs uppercase tracking-[0.25em] text-neon">
              novo agente
            </span>
          ) : selected ? (
            <>
              <span className="px-4 py-2 text-sm">
                {selected.icon}{" "}
                <span className="font-bold tracking-wider text-neon">
                  {selected.name}
                </span>
                {selected.role && (
                  <span className="ml-2 text-xs text-text-dim">{selected.role}</span>
                )}
              </span>
              <div className="ml-auto flex">
                {tabs
                  .filter((t) => t.show)
                  .map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`px-4 py-2 text-xs tracking-[0.2em] transition-colors ${
                        tab === t.id
                          ? "bg-[rgba(0,255,65,0.1)] text-neon text-glow"
                          : "text-text-dim hover:text-neon"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <span className="px-4 py-2 text-xs text-text-dim">
              selecione um agente
            </span>
          )}
        </div>

        <div className="min-h-0 flex-1">
          {creating ? (
            <ConfigForm
              agent={null}
              providers={providers}
              onSaved={(id) => {
                setCreating(false);
                setSelectedId(id);
                setTab("config");
                refresh();
              }}
              onDeleted={() => {}}
            />
          ) : selected ? (
            <>
              {selected.mode !== "task" && (
                <div className={`h-full ${tab === "chat" ? "" : "hidden"}`}>
                  <ChatTab key={selected.id} agent={selected} />
                </div>
              )}
              {selected.mode !== "chat" && (
                <div className={`h-full ${tab === "task" ? "" : "hidden"}`}>
                  <TaskTab key={selected.id} agent={selected} onRunStateChange={refresh} />
                </div>
              )}
              {tab === "runs" && <RunsTab key={selected.id} agent={selected} />}
              {tab === "config" && (
                <ConfigForm
                  key={`${selected.id}-${selected.updatedAt}`}
                  agent={selected}
                  providers={providers}
                  onSaved={() => refresh()}
                  onDeleted={() => {
                    setSelectedId(null);
                    refresh();
                  }}
                />
              )}
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
