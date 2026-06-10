"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ForceGraph3D from "react-force-graph-3d";
import { NODE_COLORS, type GraphData, type GraphNode } from "@/hooks/useGraph";
import { encodeSlug } from "@/hooks/useVault";
import type { Filters } from "./GraphFilters";

export default function NoteGraph({
  data,
  filters,
  resetSignal,
  onSelect,
}: {
  data: GraphData;
  filters: Filters;
  resetSignal: number;
  onSelect: (node: GraphNode | null) => void;
}) {
  const router = useRouter();
  // react-force-graph espera ref mutável da instância
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fgRef = useRef<any>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const containerRef = useRef<HTMLDivElement>(null);
  const lastClick = useRef<{ id: string; t: number }>({ id: "", t: 0 });

  useEffect(() => {
    const measure = () => {
      const el = containerRef.current;
      if (el) setSize({ w: el.clientWidth, h: el.clientHeight });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const filtered = useMemo(() => {
    const pass = (n: GraphNode) =>
      (!filters.folder || n.folder.split("/")[0] === filters.folder) &&
      (!filters.type || n.type === filters.type) &&
      (!filters.tag || n.tags.includes(filters.tag));
    const nodes = data.nodes.filter(pass);
    const ids = new Set(nodes.map((n) => n.id));
    const links = data.links.filter(
      (l) => ids.has(String(l.source)) && ids.has(String(l.target))
    );
    // clona: o force-graph muta os objetos (source/target viram refs)
    return {
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    };
  }, [data, filters]);

  useEffect(() => {
    if (resetSignal > 0) fgRef.current?.zoomToFit(600);
  }, [resetSignal]);

  const handleClick = useCallback(
    (node: { id?: string | number }) => {
      const id = String(node.id);
      const now = Date.now();
      if (lastClick.current.id === id && now - lastClick.current.t < 350) {
        router.push(`/editor/${encodeSlug(id)}`);
        return;
      }
      lastClick.current = { id, t: now };
      const n = data.nodes.find((x) => x.id === id) ?? null;
      onSelect(n);
    },
    [data.nodes, onSelect, router]
  );

  return (
    <div ref={containerRef} className="h-full w-full">
      <ForceGraph3D
        ref={fgRef}
        width={size.w}
        height={size.h}
        graphData={filtered}
        backgroundColor="#000003"
        nodeLabel={(n) =>
          `<div style="font-family:monospace;color:#00ff41;background:#000;border:1px solid rgba(0,255,65,.4);padding:4px 8px;font-size:11px">${
            (n as GraphNode).title
          }<br/><span style="color:#4a9e5c">${(n as GraphNode).folder} · ${
            (n as GraphNode).linkCount
          } links</span></div>`
        }
        nodeColor={(n) => NODE_COLORS[(n as GraphNode).type]}
        nodeVal={(n) => 1 + (n as GraphNode).linkCount * 0.6}
        nodeOpacity={0.9}
        linkColor={() => "rgba(0,255,65,0.25)"}
        linkWidth={0.4}
        linkDirectionalParticles={1}
        linkDirectionalParticleSpeed={0.004}
        linkDirectionalParticleWidth={1.2}
        linkDirectionalParticleColor={() => "#00ff41"}
        onNodeClick={handleClick}
        onBackgroundClick={() => onSelect(null)}
        showNavInfo={false}
      />
    </div>
  );
}
