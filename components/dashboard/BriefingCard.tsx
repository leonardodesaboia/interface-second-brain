"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import HudCard from "@/components/ui/HudCard";

interface BriefingEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  meetLink: string | null;
}

interface BriefingData {
  eventos: BriefingEvent[];
  calendarError: string | null;
  foco: string | null;
  tarefasPendentes: { text: string; section: string }[];
  bloqueios: number;
  notasRecentes: { path: string; title: string; modified: number }[];
}

function fmtHour(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function BriefingCard({ delay }: { delay?: number }) {
  const [data, setData] = useState<BriefingData | null>(null);

  useEffect(() => {
    fetch("/api/briefing")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  return (
    <HudCard title="Briefing de hoje" delay={delay}>
      {!data ? (
        <p className="animate-pulse text-xs tracking-widest text-text-dim">
          COMPILANDO BRIEFING...
        </p>
      ) : (
        <div className="grid gap-4 text-xs md:grid-cols-3">
          <div>
            <p className="mb-1.5 text-[10px] uppercase tracking-[0.2em] text-text-dim/60">
              ◷ Agenda de hoje
            </p>
            {data.eventos.length === 0 ? (
              <p className="text-text-dim">Nenhum evento hoje.</p>
            ) : (
              <ul className="space-y-1">
                {data.eventos.map((e) => (
                  <li key={e.id} className="text-text-dim">
                    <span className="text-neon">
                      {e.allDay ? "dia todo" : fmtHour(e.start)}
                    </span>{" "}
                    {e.title}
                    {e.meetLink && (
                      <a
                        href={e.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-1.5 text-[10px] uppercase text-neon hover:underline"
                      >
                        meet
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-[10px] uppercase tracking-[0.2em] text-text-dim/60">
              ▣ Pendências ({data.tarefasPendentes.length})
              {data.bloqueios > 0 && (
                <span className="ml-2 text-warn">
                  {data.bloqueios} bloqueio{data.bloqueios > 1 ? "s" : ""}
                </span>
              )}
            </p>
            {data.foco && (
              <p className="mb-1 truncate text-text-dim">
                foco: <span className="text-neon">{data.foco}</span>
              </p>
            )}
            {data.tarefasPendentes.length === 0 ? (
              <p className="text-text-dim">Tudo em dia no Painel.</p>
            ) : (
              <ul className="space-y-1">
                {data.tarefasPendentes.slice(0, 4).map((t, i) => (
                  <li key={i} className="truncate text-text-dim">
                    ▸ {t.text}
                  </li>
                ))}
                {data.tarefasPendentes.length > 4 && (
                  <li className="text-text-dim/60">
                    +{data.tarefasPendentes.length - 4} no Painel
                  </li>
                )}
              </ul>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-[10px] uppercase tracking-[0.2em] text-text-dim/60">
              ▤ Notas (últimas 24h)
            </p>
            {data.notasRecentes.length === 0 ? (
              <p className="text-text-dim">Nenhuma nota modificada.</p>
            ) : (
              <ul className="space-y-1">
                {data.notasRecentes.map((n) => (
                  <li key={n.path} className="truncate">
                    <Link
                      href={`/editor/${n.path
                        .split("/")
                        .map(encodeURIComponent)
                        .join("/")}`}
                      className="text-text-dim transition-colors hover:text-neon"
                    >
                      ▸ {n.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </HudCard>
  );
}
