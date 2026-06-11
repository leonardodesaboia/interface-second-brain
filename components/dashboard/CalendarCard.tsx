"use client";
import { useEffect, useState } from "react";
import HudCard from "@/components/ui/HudCard";

interface CalendarEvent {
  id: string;
  title: string;
  location: string | null;
  start: string;
  end: string;
  allDay: boolean;
  link: string | null;
  meetLink: string | null;
}

interface CalendarData {
  configured: boolean;
  error?: string;
  events: CalendarEvent[];
}

function fmtEventDate(e: CalendarEvent): string {
  const start = new Date(e.start);
  const day = start.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
  if (e.allDay) return `${day} · dia todo`;
  const time = start.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day} · ${time}`;
}

export default function CalendarCard({ delay }: { delay?: number }) {
  const [data, setData] = useState<CalendarData | null>(null);

  useEffect(() => {
    fetch("/api/calendar")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (data && !data.configured) return null;

  return (
    <HudCard title="Próximos eventos" delay={delay}>
      {!data ? (
        <p className="animate-pulse text-xs tracking-widest text-text-dim">
          CARREGANDO AGENDA...
        </p>
      ) : data.error ? (
        <p className="text-xs text-warn">Google Calendar: {data.error}</p>
      ) : data.events.length === 0 ? (
        <p className="text-xs text-text-dim">
          Nenhum evento nos próximos 14 dias.
        </p>
      ) : (
        <ul className="space-y-2 text-xs">
          {data.events.slice(0, 8).map((e) => (
            <li key={e.id} className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 flex-1 truncate">
                {e.link ? (
                  <a
                    href={e.link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-text-dim transition-colors hover:text-neon"
                  >
                    ▸ {e.title}
                  </a>
                ) : (
                  <span className="text-text-dim">▸ {e.title}</span>
                )}
                {e.meetLink && (
                  <a
                    href={e.meetLink}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-[10px] uppercase text-neon hover:underline"
                  >
                    meet
                  </a>
                )}
              </span>
              <span className="shrink-0 text-[10px] text-text-dim/60">
                {fmtEventDate(e)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </HudCard>
  );
}
