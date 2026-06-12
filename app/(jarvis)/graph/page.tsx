"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import GraphFilters, { type Filters } from "@/components/graph/GraphFilters";
import OrphanPanel from "@/components/graph/OrphanPanel";
import GlitchText from "@/components/ui/GlitchText";
import NeonButton from "@/components/ui/NeonButton";
import { useGraph, NODE_COLORS, type GraphNode } from "@/hooks/useGraph";
import { encodeSlug } from "@/hooks/useVault";

const NoteGraph = dynamic(() => import("@/components/graph/NoteGraph"), {
  ssr: false,
  loading: () => (
    <p className="flex h-full items-center justify-center text-xs tracking-[0.3em] text-text-dim animate-pulse">
      RENDERIZANDO GRAFO 3D...
    </p>
  ),
});

interface NotePreview {
  title: string;
  content: string;
}

export default function GraphPage() {
  const { data, error, reload } = useGraph();
  const [filters, setFilters] = useState<Filters>({ folder: "", tag: "", type: "" });
  const [resetSignal, setResetSignal] = useState(0);
  const [selected, setSelected] = useState<GraphNode | null>(null);
  const [preview, setPreview] = useState<NotePreview | null>(null);

  useEffect(() => {
    if (!selected) {
      setPreview(null);
      return;
    }
    fetch(`/api/vault/${encodeSlug(selected.id)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((n) => setPreview({ title: n.title, content: n.content }))
      .catch(() => setPreview(null));
  }, [selected]);

  return (
    <div className="relative -m-6 h-[calc(100%+3rem)] overflow-hidden">
      <header className="absolute right-4 top-4 z-10 text-right">
        <h1 className="text-xl font-bold tracking-wide">
          <GlitchText text="NEURAL GRAPH" />
        </h1>
        <p className="text-[10px] uppercase tracking-[0.25em] text-text-dim">
          {data ? `${data.nodes.length} nós · ${data.links.length} conexões` : "..."}
        </p>
      </header>

      {data && (
        <GraphFilters
          nodes={data.nodes}
          filters={filters}
          onChange={setFilters}
          onReset={() => setResetSignal((s) => s + 1)}
        />
      )}

      {error && (
        <p className="flex h-full items-center justify-center text-sm text-alert">
          {error}
        </p>
      )}

      {data && (
        <NoteGraph
          data={data}
          filters={filters}
          resetSignal={resetSignal}
          onSelect={setSelected}
        />
      )}

      <OrphanPanel onApplied={reload} />

      {/* painel lateral da nota selecionada */}
      <AnimatePresence>
        {selected && (
          <motion.aside
            initial={{ x: 380, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 380, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="hud-clip absolute bottom-4 right-4 top-16 z-10 flex w-96 flex-col border border-[rgba(0,255,65,0.3)] bg-black/90"
          >
            <header className="flex items-start justify-between gap-2 border-b border-[rgba(0,255,65,0.2)] p-4">
              <div>
                <p
                  className="text-[10px] uppercase tracking-[0.25em]"
                  style={{ color: NODE_COLORS[selected.type] }}
                >
                  {selected.type} · {selected.linkCount} links
                </p>
                <h2 className="mt-1 text-sm font-bold text-neon text-glow">
                  {selected.title}
                </h2>
                <p className="text-[10px] text-text-dim">{selected.folder}</p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="text-text-dim hover:text-alert"
              >
                ✕
              </button>
            </header>
            <pre className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap p-4 text-xs leading-relaxed text-text-dim">
              {preview?.content?.slice(0, 4000) ?? "carregando..."}
            </pre>
            <footer className="border-t border-[rgba(0,255,65,0.2)] p-3">
              <Link href={`/editor/${encodeSlug(selected.id)}`}>
                <NeonButton className="w-full">Abrir no editor →</NeonButton>
              </Link>
            </footer>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
