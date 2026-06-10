"use client";
import { NODE_COLORS, type GraphNode } from "@/hooks/useGraph";

export interface Filters {
  folder: string;
  tag: string;
  type: string;
}

const TYPE_LABELS: Record<string, string> = {
  moc: "Maps / MOCs",
  project: "Projetos",
  decision: "Decisões",
  inbox: "Inbox",
  journal: "Journals",
  note: "Notas",
};

export default function GraphFilters({
  nodes,
  filters,
  onChange,
  onReset,
}: {
  nodes: GraphNode[];
  filters: Filters;
  onChange: (f: Filters) => void;
  onReset: () => void;
}) {
  const folders = [...new Set(nodes.map((n) => n.folder.split("/")[0]))].sort();
  const tags = [...new Set(nodes.flatMap((n) => n.tags))].sort();

  const sel =
    "w-full border border-[rgba(0,255,65,0.3)] bg-black px-2 py-1.5 text-xs text-neon focus:outline-none";

  return (
    <div className="hud-clip absolute left-4 top-4 z-10 w-60 space-y-3 border border-[rgba(0,255,65,0.25)] bg-black/85 p-4">
      <p className="text-[10px] uppercase tracking-[0.25em] text-text-dim">
        Filtros
      </p>
      <select
        value={filters.folder}
        onChange={(e) => onChange({ ...filters, folder: e.target.value })}
        className={sel}
      >
        <option value="">pasta: todas</option>
        {folders.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <select
        value={filters.type}
        onChange={(e) => onChange({ ...filters, type: e.target.value })}
        className={sel}
      >
        <option value="">tipo: todos</option>
        {Object.entries(TYPE_LABELS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <select
        value={filters.tag}
        onChange={(e) => onChange({ ...filters, tag: e.target.value })}
        className={sel}
      >
        <option value="">tag: todas</option>
        {tags.map((t) => (
          <option key={t} value={t}>
            #{t}
          </option>
        ))}
      </select>
      <button
        onClick={onReset}
        className="w-full border border-[rgba(0,255,65,0.35)] px-2 py-1.5 text-xs uppercase tracking-widest text-neon transition-all hover:bg-[rgba(0,255,65,0.08)]"
      >
        ⊙ Reset view
      </button>
      <div className="space-y-1 border-t border-[rgba(0,255,65,0.15)] pt-2">
        {Object.entries(TYPE_LABELS).map(([k, v]) => (
          <p key={k} className="flex items-center gap-2 text-[10px] text-text-dim">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: NODE_COLORS[k as GraphNode["type"]] }}
            />
            {v}
          </p>
        ))}
      </div>
    </div>
  );
}
