"use client";
import { useEffect, useState } from "react";

export interface GraphNode {
  id: string;
  title: string;
  type: "moc" | "project" | "decision" | "inbox" | "journal" | "note";
  folder: string;
  tags: string[];
  linkCount: number;
}

export interface GraphLink {
  source: string;
  target: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

export const NODE_COLORS: Record<GraphNode["type"], string> = {
  moc: "#00ff41",
  project: "#00bfff",
  decision: "#ffcc00",
  inbox: "#666666",
  journal: "#cc00ff",
  note: "#008f11",
};

export function useGraph() {
  const [data, setData] = useState<GraphData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    fetch("/api/graph")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError("Falha ao carregar o grafo"));
  }, [version]);

  return { data, error, reload: () => setVersion((v) => v + 1) };
}
