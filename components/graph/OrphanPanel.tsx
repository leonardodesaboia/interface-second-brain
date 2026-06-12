"use client";
import { useCallback, useEffect, useState } from "react";

interface Orphan {
  path: string;
  title: string;
  folder: string;
  modified: number;
}

export default function OrphanPanel({ onApplied }: { onApplied: () => void }) {
  const [orphans, setOrphans] = useState<Orphan[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Record<string, string[]>>({});
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/graph/orphans")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setOrphans(d.orphans))
      .catch(() => setError("Falha ao listar notas órfãs"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function suggest(path: string) {
    setBusy(path);
    setError(null);
    try {
      const res = await fetch("/api/graph/orphans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "suggest", path }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuggestions((s) => ({ ...s, [path]: data.suggestions }));
      setChosen((c) => ({ ...c, [path]: data.suggestions }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao sugerir links");
    } finally {
      setBusy(null);
    }
  }

  async function apply(path: string) {
    const links = chosen[path] ?? [];
    if (links.length === 0) return;
    setBusy(path);
    setError(null);
    try {
      const res = await fetch("/api/graph/orphans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply", path, links }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOrphans((o) => o?.filter((n) => n.path !== path) ?? null);
      onApplied();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao aplicar links");
    } finally {
      setBusy(null);
    }
  }

  function toggle(path: string, title: string) {
    setChosen((c) => {
      const cur = c[path] ?? [];
      return {
        ...c,
        [path]: cur.includes(title)
          ? cur.filter((t) => t !== title)
          : [...cur, title],
      };
    });
  }

  const count = orphans?.length ?? 0;

  return (
    <div className="hud-clip absolute bottom-4 left-4 z-10 w-72 border border-[rgba(255,204,0,0.35)] bg-black/85">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
      >
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#ffcc00]">
          ⚠ Notas órfãs {orphans ? `(${count})` : "(...)"}
        </span>
        <span className="text-xs text-text-dim">{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div className="max-h-72 space-y-3 overflow-y-auto border-t border-[rgba(255,204,0,0.2)] p-3">
          {error && <p className="text-[10px] text-alert">{error}</p>}
          {count === 0 && orphans && (
            <p className="text-[10px] text-text-dim">
              Nenhuma nota órfã — grafo 100% conectado.
            </p>
          )}
          {orphans?.slice(0, 50).map((o) => (
            <div
              key={o.path}
              className="space-y-1.5 border border-[rgba(0,255,65,0.15)] p-2"
            >
              <p className="text-xs text-neon">{o.title}</p>
              <p className="text-[9px] text-text-dim">{o.folder}</p>

              {suggestions[o.path] ? (
                suggestions[o.path].length === 0 ? (
                  <p className="text-[10px] text-text-dim">
                    Nenhuma conexão óbvia encontrada.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {suggestions[o.path].map((t) => (
                      <label
                        key={t}
                        className="flex items-center gap-2 text-[10px] text-text-dim"
                      >
                        <input
                          type="checkbox"
                          checked={(chosen[o.path] ?? []).includes(t)}
                          onChange={() => toggle(o.path, t)}
                          className="accent-[#00ff41]"
                        />
                        [[{t}]]
                      </label>
                    ))}
                    <button
                      onClick={() => apply(o.path)}
                      disabled={busy === o.path || (chosen[o.path] ?? []).length === 0}
                      className="mt-1 w-full border border-[rgba(0,255,65,0.35)] px-2 py-1 text-[10px] uppercase tracking-widest text-neon transition-all hover:bg-[rgba(0,255,65,0.08)] disabled:opacity-40"
                    >
                      {busy === o.path ? "aplicando..." : "✓ Aplicar links"}
                    </button>
                  </div>
                )
              ) : (
                <button
                  onClick={() => suggest(o.path)}
                  disabled={busy !== null}
                  className="w-full border border-[rgba(255,204,0,0.35)] px-2 py-1 text-[10px] uppercase tracking-widest text-[#ffcc00] transition-all hover:bg-[rgba(255,204,0,0.08)] disabled:opacity-40"
                >
                  {busy === o.path ? "analisando..." : "◈ Sugerir links"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
