"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import GlitchText from "@/components/ui/GlitchText";
import HudCard from "@/components/ui/HudCard";
import { encodeSlug } from "@/hooks/useVault";

interface ProjectData {
  name: string;
  dir: string;
  claudeMd: string | null;
  recentNotes: { path: string; title: string; modified: number }[];
  noteCount: number;
}

// Metas fixas definidas no spec
const METRICS: Record<
  string,
  { label: string; value: string; progress?: number }[]
> = {
  AllSet: [
    { label: "Status MVP", value: "em testes" },
    { label: "TCC", value: "planejamento ativo" },
  ],
  Eleva: [
    { label: "Leads mapeados", value: "0 / 10", progress: 0 },
    { label: "Propostas enviadas", value: "0 / 1", progress: 0 },
    { label: "Receita vs meta", value: "R$0 / R$3.800/mês", progress: 0 },
  ],
  "Conteúdo Pessoal": [
    { label: "Posts publicados", value: "0 / 1 (próximo Reel)", progress: 0 },
    { label: "Seguidores", value: "configure a API do Instagram" },
  ],
  "Plataforma 3D": [
    { label: "Lojas validadas", value: "0 / 20", progress: 0 },
    { label: "Makers validados", value: "0 / 20", progress: 0 },
    { label: "Status geral", value: "validação pendente" },
  ],
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjects(d.projects ?? []))
      .catch(() => {});
  }, []);

  const current = projects[active];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-wide">
          <GlitchText text="PROJECTS" />
        </h1>
        <p className="mt-1 text-xs uppercase tracking-[0.25em] text-text-dim">
          frentes ativas de execução
        </p>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-[rgba(0,255,65,0.15)] pb-3">
        {projects.map((p, i) => (
          <button
            key={p.name}
            onClick={() => setActive(i)}
            className={`relative px-4 py-2 text-xs uppercase tracking-[0.2em] transition-all ${
              i === active
                ? "text-neon text-glow"
                : "text-text-dim hover:text-neon"
            }`}
          >
            {p.name}
            {i === active && (
              <motion.span
                layoutId="tab-indicator"
                className="absolute bottom-[-13px] left-0 h-0.5 w-full bg-neon shadow-[0_0_8px_rgba(0,255,65,0.8)]"
              />
            )}
          </button>
        ))}
      </div>

      {!current ? (
        <p className="animate-pulse text-xs tracking-widest text-text-dim">
          CARREGANDO PROJETOS...
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-1">
            <HudCard title="Métricas">
              <ul className="space-y-4">
                {(METRICS[current.name] ?? []).map((m) => (
                  <li key={m.label}>
                    <p className="text-[10px] uppercase tracking-wider text-text-dim">
                      {m.label}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-neon">
                      {m.value}
                    </p>
                    {m.progress !== undefined && (
                      <div className="mt-1.5 h-1 w-full bg-[rgba(0,255,65,0.1)]">
                        <motion.div
                          className="h-full bg-neon shadow-[0_0_6px_rgba(0,255,65,0.8)]"
                          initial={{ width: 0 }}
                          animate={{ width: `${m.progress}%` }}
                          transition={{ duration: 0.7 }}
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </HudCard>

            <HudCard title={`Últimas notas [${current.noteCount} no projeto]`} delay={0.1}>
              <ul className="space-y-1.5 text-xs">
                {current.recentNotes.map((n) => (
                  <li key={n.path}>
                    <Link
                      href={`/editor/${encodeSlug(n.path)}`}
                      className="text-text-dim transition-colors hover:text-neon"
                    >
                      ▸ {n.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </HudCard>
          </div>

          <div className="xl:col-span-2">
            <HudCard title={`${current.name} // CLAUDE.md`} delay={0.05}>
              {current.claudeMd ? (
                <pre className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-text-dim">
                  {current.claudeMd}
                </pre>
              ) : (
                <p className="text-xs text-text-dim">
                  CLAUDE.md não encontrado em {current.dir}.
                </p>
              )}
            </HudCard>
          </div>
        </div>
      )}
    </div>
  );
}
