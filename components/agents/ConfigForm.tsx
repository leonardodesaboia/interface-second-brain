"use client";
import { useState } from "react";
import NeonButton from "@/components/ui/NeonButton";
import { AgentView, ProviderInfo } from "./types";

interface FormState {
  name: string;
  icon: string;
  role: string;
  provider: "claude" | "codex";
  model: string;
  mode: "chat" | "task" | "both";
  systemPrompt: string;
  contextNotes: string;
  workdir: string;
  permissions: "ler" | "editar" | "total";
  timeoutMin: string;
}

function toForm(agent: AgentView | null): FormState {
  return {
    name: agent?.name ?? "",
    icon: agent?.icon ?? "🤖",
    role: agent?.role ?? "",
    provider: agent?.provider ?? "claude",
    model: agent?.model ?? "",
    mode: agent?.mode ?? "chat",
    systemPrompt: agent?.systemPrompt ?? "",
    contextNotes: (agent?.contextNotes ?? []).join("\n"),
    workdir: agent?.workdir ?? "",
    permissions: agent?.permissions ?? "ler",
    timeoutMin: agent?.timeoutMin ? String(agent.timeoutMin) : "",
  };
}

const inputCls =
  "w-full border border-[rgba(0,255,65,0.25)] bg-black/60 px-3 py-2 text-sm outline-none placeholder:text-text-dim focus:border-neon";
const labelCls = "block text-[10px] uppercase tracking-widest text-text-dim mb-1";

export default function ConfigForm({
  agent,
  providers,
  onSaved,
  onDeleted,
}: {
  agent: AgentView | null;
  providers: ProviderInfo[];
  onSaved: (agentId: string) => void;
  onDeleted: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => toForm(agent));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      icon: form.icon.trim() || "🤖",
      role: form.role.trim(),
      provider: form.provider,
      model: form.model.trim() || undefined,
      mode: form.mode,
      systemPrompt: form.systemPrompt,
      contextNotes: form.contextNotes
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      workdir: form.workdir.trim() || undefined,
      permissions: form.permissions,
      timeoutMin: form.timeoutMin ? Number(form.timeoutMin) : undefined,
    };
    try {
      const res = await fetch(agent ? `/api/agents/${agent.id}` : "/api/agents", {
        method: agent ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `Erro ${res.status}`);
      onSaved(data.agent.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!agent || !confirm(`Remover o agente "${agent.name}"?`)) return;
    const res = await fetch(`/api/agents/${agent.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? `Erro ${res.status}`);
      return;
    }
    onDeleted();
  };

  const taskMode = form.mode !== "chat";

  return (
    <div className="space-y-4 overflow-y-auto p-4">
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <div>
          <label className={labelCls}>nome</label>
          <input
            className={inputCls}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Dev AllSet"
          />
        </div>
        <div>
          <label className={labelCls}>ícone</label>
          <input
            className={inputCls}
            value={form.icon}
            onChange={(e) => set("icon", e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>função (1 linha)</label>
        <input
          className={inputCls}
          value={form.role}
          onChange={(e) => set("role", e.target.value)}
          placeholder="refatora e testa o backend da AllSet"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>provedor</label>
          <select
            className={inputCls}
            value={form.provider}
            onChange={(e) => set("provider", e.target.value as FormState["provider"])}
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id} disabled={!p.available}>
                {p.label}
                {p.available ? "" : " (indisponível)"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>modo</label>
          <select
            className={inputCls}
            value={form.mode}
            onChange={(e) => set("mode", e.target.value as FormState["mode"])}
          >
            <option value="chat">chat</option>
            <option value="task">task</option>
            <option value="both">both</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>modelo (opcional)</label>
          <input
            className={inputCls}
            value={form.model}
            onChange={(e) => set("model", e.target.value)}
            placeholder="padrão do provedor"
          />
        </div>
      </div>

      {taskMode && (
        <div className="grid grid-cols-[1fr_12rem_6rem] gap-3">
          <div>
            <label className={labelCls}>workdir</label>
            <input
              className={inputCls}
              value={form.workdir}
              onChange={(e) => set("workdir", e.target.value)}
              placeholder="~/Desktop/projeto"
            />
          </div>
          <div>
            <label className={labelCls}>permissões (task)</label>
            <select
              className={inputCls}
              value={form.permissions}
              onChange={(e) =>
                set("permissions", e.target.value as FormState["permissions"])
              }
            >
              <option value="ler">ler (read-only)</option>
              <option value="editar">editar (sem comandos)</option>
              <option value="total">total (com comandos)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>timeout (min)</label>
            <input
              className={inputCls}
              value={form.timeoutMin}
              onChange={(e) => set("timeoutMin", e.target.value.replace(/\D/g, ""))}
              placeholder="10"
            />
          </div>
        </div>
      )}

      <div>
        <label className={labelCls}>prompt padrão (system prompt)</label>
        <textarea
          className={`${inputCls} resize-y`}
          rows={5}
          value={form.systemPrompt}
          onChange={(e) => set("systemPrompt", e.target.value)}
          placeholder="Você é..."
        />
      </div>

      <div>
        <label className={labelCls}>
          notas de contexto do vault (1 caminho por linha)
        </label>
        <textarea
          className={`${inputCls} resize-y font-mono text-xs`}
          rows={3}
          value={form.contextNotes}
          onChange={(e) => set("contextNotes", e.target.value)}
          placeholder="00 Notes/Concepts/Conteudo Pessoal.md"
        />
      </div>

      {error && <p className="text-xs text-alert">✗ {error}</p>}

      <div className="flex items-center gap-3">
        <NeonButton variant="solid" onClick={save} disabled={saving || !form.name.trim()}>
          {saving ? "salvando…" : agent ? "salvar" : "criar agente"}
        </NeonButton>
        {agent && (
          <NeonButton variant="alert" onClick={remove}>
            remover agente
          </NeonButton>
        )}
      </div>
    </div>
  );
}
