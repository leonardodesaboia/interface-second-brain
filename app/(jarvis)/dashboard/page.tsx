"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import GlitchText from "@/components/ui/GlitchText";
import HudCard from "@/components/ui/HudCard";
import ExecutionPanel, {
  type PainelData,
} from "@/components/dashboard/ExecutionPanel";
import ProjectCard from "@/components/dashboard/ProjectCard";
import CalendarCard from "@/components/dashboard/CalendarCard";
import BriefingCard from "@/components/dashboard/BriefingCard";
import ReviewButton from "@/components/dashboard/ReviewButton";

interface VaultFileMeta {
  path: string;
  title: string;
  modified: number;
}

const PROJECTS = [
  { name: "AllSet", status: "MVP em testes", detail: "produto + TCC" },
  { name: "Eleva", status: "captação", detail: "meta R$3.800/mês" },
  { name: "Conteúdo Pessoal", status: "produção", detail: "posts + LinkedIn" },
  { name: "Plataforma 3D", status: "validação", detail: "20 lojas + 20 makers" },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "Boa madrugada";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

export default function DashboardPage() {
  const [painel, setPainel] = useState<PainelData | null>(null);
  const [recent, setRecent] = useState<VaultFileMeta[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadPainel = useCallback(() => {
    fetch("/api/painel")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setPainel)
      .catch(() => setError("Falha ao ler o Painel de Execução do vault."));
  }, []);

  useEffect(() => {
    loadPainel();
    fetch("/api/vault")
      .then((r) => r.json())
      .then((d) => setRecent((d.files ?? []).slice(0, 6)))
      .catch(() => {});
  }, [loadPainel]);

  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">
            <GlitchText text={`${greeting()}, Leonardo.`} />
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.25em] text-text-dim">
            {today}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="text-[10px] uppercase tracking-[0.3em] text-text-dim">
            painel de execução // sistema operacional pessoal
          </p>
          <ReviewButton />
        </div>
      </header>

      {error && (
        <p className="border border-[rgba(255,0,0,0.4)] bg-[rgba(255,0,0,0.06)] p-3 text-xs text-alert">
          {error}
        </p>
      )}

      <BriefingCard delay={0.1} />

      {painel ? (
        <ExecutionPanel painel={painel} onRefresh={loadPainel} />
      ) : (
        !error && (
          <p className="animate-pulse text-xs tracking-widest text-text-dim">
            CARREGANDO PAINEL...
          </p>
        )
      )}

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {PROJECTS.map((p, i) => (
          <ProjectCard key={p.name} {...p} delay={0.25 + i * 0.07} />
        ))}
      </section>

      <CalendarCard delay={0.35} />

      <HudCard title="Últimas notas modificadas" delay={0.4}>
        <ul className="space-y-1.5 text-xs">
          {recent.map((f) => (
            <li key={f.path} className="flex items-baseline justify-between gap-4">
              <Link
                href={`/editor/${f.path
                  .split("/")
                  .map(encodeURIComponent)
                  .join("/")}`}
                className="truncate text-text-dim transition-colors hover:text-neon"
              >
                ▸ {f.title}
              </Link>
              <span className="shrink-0 text-[10px] text-text-dim/60">
                {new Date(f.modified).toLocaleString("pt-BR")}
              </span>
            </li>
          ))}
        </ul>
      </HudCard>
    </div>
  );
}
