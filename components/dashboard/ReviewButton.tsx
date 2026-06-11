"use client";
import { useState } from "react";
import Link from "next/link";
import NeonButton from "@/components/ui/NeonButton";

export default function ReviewButton() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ path?: string; error?: string } | null>(
    null
  );

  const generate = async () => {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/review", { method: "POST" });
      const data = await res.json();
      setResult(data.ok ? { path: data.path } : { error: data.error });
    } catch {
      setResult({ error: "Falha de rede ao gerar a review." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {result?.path && (
        <Link
          href={`/editor/${result.path.split("/").map(encodeURIComponent).join("/")}`}
          className="text-[10px] uppercase tracking-widest text-neon hover:underline"
        >
          ▸ abrir review
        </Link>
      )}
      {result?.error && (
        <span className="text-[10px] text-warn">{result.error}</span>
      )}
      <NeonButton onClick={generate} disabled={busy}>
        {busy ? "gerando review..." : "📋 review semanal"}
      </NeonButton>
    </div>
  );
}
