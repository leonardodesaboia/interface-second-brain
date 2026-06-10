"use client";
import { useEffect, useState } from "react";

export interface VaultFileMeta {
  path: string;
  title: string;
  frontmatter: Record<string, unknown>;
  modified: number;
  size: number;
}

export function useVault() {
  const [files, setFiles] = useState<VaultFileMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/vault")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setFiles(d.files ?? []))
      .catch(() => setError("Falha ao carregar o vault"))
      .finally(() => setLoading(false));
  }, []);

  return { files, loading, error };
}

export function encodeSlug(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}
