"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import GlitchText from "@/components/ui/GlitchText";
import HudCard from "@/components/ui/HudCard";
import NeonButton from "@/components/ui/NeonButton";

interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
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
  timeZone: string | null;
  events: CalendarEvent[];
}

type View = "month" | "week";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function weekStart(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() - out.getDay());
  return out;
}

function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

const inputCls =
  "w-full border border-[rgba(0,255,65,0.25)] bg-black px-2 py-1.5 text-xs text-text " +
  "outline-none transition-colors focus:border-neon placeholder:text-text-dim/40";

export default function CalendarPage() {
  const today = useMemo(() => new Date(), []);
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [data, setData] = useState<CalendarData | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  // formulário de novo evento
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => toDateInput(new Date()));
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const range = useMemo(() => {
    if (view === "month") {
      return {
        from: new Date(cursor.getFullYear(), cursor.getMonth(), 1),
        to: new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1),
      };
    }
    const start = weekStart(cursor);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { from: start, to: end };
  }, [view, cursor]);

  const load = useCallback(() => {
    setLoading(true);
    fetch(
      `/api/calendar?from=${encodeURIComponent(
        range.from.toISOString()
      )}&to=${encodeURIComponent(range.to.toISOString())}`
    )
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [range]);

  useEffect(() => {
    setSelected(null);
    load();
  }, [load]);

  const navigate = (dir: -1 | 1) => {
    setCursor((c) => {
      const next = new Date(c);
      if (view === "month") next.setMonth(next.getMonth() + dir, 1);
      else next.setDate(next.getDate() + dir * 7);
      return next;
    });
  };
  const goToday = () =>
    setCursor(new Date(today.getFullYear(), today.getMonth(), today.getDate()));

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of data?.events ?? []) {
      const k = dayKey(new Date(e.start));
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return map;
  }, [data]);

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const daysInMonth = new Date(
      cursor.getFullYear(),
      cursor.getMonth() + 1,
      0
    ).getDate();
    const out: (Date | null)[] = Array(first.getDay()).fill(null);
    for (let d = 1; d <= daysInMonth; d++)
      out.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    return out;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = weekStart(cursor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [cursor]);

  const listed = useMemo(() => {
    const all = [...(data?.events ?? [])].sort(
      (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
    );
    if (!selected) return all;
    return all.filter((e) => dayKey(new Date(e.start)) === selected);
  }, [data, selected]);

  const todayKey = dayKey(today);

  const headerLabel =
    view === "month"
      ? `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`
      : `${weekDays[0].toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} — ${weekDays[6].toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })}`;

  const submitEvent = async () => {
    if (!title.trim()) {
      setFormError("Dê um título ao evento.");
      return;
    }
    setSaving(true);
    setFormError(null);
    const body = allDay
      ? { title, allDay: true, start: date, end: date, location, description }
      : {
          title,
          allDay: false,
          start: new Date(`${date}T${startTime}`).toISOString(),
          end: new Date(`${date}T${endTime}`).toISOString(),
          location,
          description,
        };
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await res.json();
      if (!result.ok) {
        setFormError(result.error ?? "Falha ao criar evento.");
      } else {
        setShowForm(false);
        setTitle("");
        setLocation("");
        setDescription("");
        load();
      }
    } catch {
      setFormError("Falha de rede ao criar evento.");
    } finally {
      setSaving(false);
    }
  };

  const renderDayCell = (date: Date, tall: boolean) => {
    const k = dayKey(date);
    const events = eventsByDay.get(k) ?? [];
    const isToday = k === todayKey;
    const isSelected = k === selected;
    const max = tall ? 6 : 2;
    return (
      <button
        key={k}
        onClick={() => setSelected(isSelected ? null : k)}
        className={`${tall ? "min-h-40" : "min-h-16"} border p-1 text-left align-top transition-all ${
          isSelected
            ? "border-neon box-glow"
            : isToday
              ? "border-[rgba(0,255,65,0.5)]"
              : "border-[rgba(0,255,65,0.12)] hover:border-[rgba(0,255,65,0.4)]"
        }`}
      >
        <span
          className={`text-[11px] ${isToday ? "font-bold text-neon" : "text-text-dim"}`}
        >
          {date.getDate()}
        </span>
        <div className="mt-0.5 space-y-0.5">
          {events.slice(0, max).map((e) => (
            <p
              key={e.id}
              className="truncate text-[9px] leading-tight text-neon/80"
            >
              {!e.allDay && (
                <span className="text-text-dim/70">
                  {new Date(e.start).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                </span>
              )}
              {e.title}
            </p>
          ))}
          {events.length > max && (
            <p className="text-[9px] text-text-dim/60">+{events.length - max}</p>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">
            <GlitchText text="CALENDAR" />
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.25em] text-text-dim">
            google calendar · agenda
          </p>
        </div>
        <div className="flex gap-2">
          <NeonButton onClick={() => setShowForm((s) => !s)}>
            {showForm ? "✕ cancelar" : "+ evento"}
          </NeonButton>
          <NeonButton onClick={load} disabled={loading}>
            {loading ? "sincronizando..." : "⟳ refresh"}
          </NeonButton>
        </div>
      </header>

      {data && !data.configured ? (
        <HudCard title="Configuração necessária" accent="warn">
          <p className="text-xs text-text-dim">
            Google Calendar não configurado — ver{" "}
            <span className="text-neon">docs/TUTORIAL-CHAVES.md</span> (seção 5).
          </p>
        </HudCard>
      ) : (
        <>
          {data?.error && (
            <p className="border border-[rgba(255,204,0,0.3)] bg-[rgba(255,204,0,0.05)] p-3 text-xs text-warn">
              Google Calendar: {data.error}
            </p>
          )}

          {showForm && (
            <HudCard title="Novo evento">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <input
                    className={inputCls}
                    placeholder="Título do evento *"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="date"
                    className={inputCls}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                  <label className="flex shrink-0 items-center gap-2 text-[11px] text-text-dim">
                    <input
                      type="checkbox"
                      checked={allDay}
                      onChange={(e) => setAllDay(e.target.checked)}
                      className="accent-[#00ff41]"
                    />
                    dia todo
                  </label>
                </div>
                {!allDay && (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      className={inputCls}
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                    />
                    <span className="text-text-dim">—</span>
                    <input
                      type="time"
                      className={inputCls}
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                    />
                  </div>
                )}
                <input
                  className={inputCls}
                  placeholder="Local (opcional)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <input
                  className={inputCls}
                  placeholder="Descrição (opcional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              {formError && (
                <p className="mt-2 text-[11px] text-warn">{formError}</p>
              )}
              <div className="mt-3">
                <NeonButton onClick={submitEvent} disabled={saving}>
                  {saving ? "criando..." : "▸ criar evento"}
                </NeonButton>
              </div>
            </HudCard>
          )}

          <HudCard>
            <div className="mb-4 flex items-center justify-between">
              <button
                onClick={() => navigate(-1)}
                className="border border-[rgba(0,255,65,0.2)] px-3 py-1.5 text-xs text-text-dim transition-all hover:text-neon hover:box-glow"
              >
                ◀
              </button>
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-neon">
                  {headerLabel}
                </h2>
                <button
                  onClick={goToday}
                  className="border border-[rgba(0,255,65,0.2)] px-2 py-1 text-[10px] uppercase tracking-widest text-text-dim transition-all hover:text-neon"
                >
                  hoje
                </button>
                <span className="text-text-dim/40">|</span>
                {(["month", "week"] as View[]).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    className={`border px-2 py-1 text-[10px] uppercase tracking-widest transition-all ${
                      view === v
                        ? "border-neon text-neon box-glow"
                        : "border-[rgba(0,255,65,0.2)] text-text-dim hover:text-neon"
                    }`}
                  >
                    {v === "month" ? "mês" : "semana"}
                  </button>
                ))}
              </div>
              <button
                onClick={() => navigate(1)}
                className="border border-[rgba(0,255,65,0.2)] px-3 py-1.5 text-xs text-text-dim transition-all hover:text-neon hover:box-glow"
              >
                ▶
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="px-1 py-1 text-center text-[10px] uppercase tracking-widest text-text-dim/60"
                >
                  {d}
                </div>
              ))}
              {view === "month"
                ? monthCells.map((date, i) =>
                    date ? renderDayCell(date, false) : <div key={`empty-${i}`} />
                  )
                : weekDays.map((date) => renderDayCell(date, true))}
            </div>
          </HudCard>

          <section className="space-y-3">
            <h2 className="text-xs uppercase tracking-[0.25em] text-text-dim">
              {selected
                ? "Eventos do dia selecionado"
                : view === "month"
                  ? `Eventos de ${MONTHS[cursor.getMonth()]}`
                  : "Eventos da semana"}
              {selected && (
                <button
                  onClick={() => setSelected(null)}
                  className="ml-3 border border-[rgba(0,255,65,0.2)] px-2 py-0.5 text-[10px] text-text-dim hover:text-neon"
                >
                  limpar filtro
                </button>
              )}
            </h2>
            {!data ? (
              <p className="animate-pulse text-xs tracking-widest text-text-dim">
                CARREGANDO AGENDA...
              </p>
            ) : listed.length === 0 ? (
              <p className="text-xs text-text-dim">
                Nenhum evento{" "}
                {selected
                  ? "neste dia"
                  : view === "month"
                    ? "neste mês"
                    : "nesta semana"}
                .
              </p>
            ) : (
              listed.map((e, i) => (
                <HudCard key={e.id} delay={i * 0.04}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-neon">
                        {e.link ? (
                          <a
                            href={e.link}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline"
                          >
                            {e.title}
                          </a>
                        ) : (
                          e.title
                        )}
                      </p>
                      <p className="mt-1 text-[11px] text-text-dim">
                        {e.allDay
                          ? `${new Date(e.start).toLocaleDateString("pt-BR")} · dia todo`
                          : `${new Date(e.start).toLocaleString("pt-BR", {
                              weekday: "short",
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })} — ${new Date(e.end).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}`}
                        {e.location && ` · ${e.location}`}
                      </p>
                      {e.description && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-text-dim/70">
                          {e.description}
                        </p>
                      )}
                    </div>
                    {e.meetLink && (
                      <a
                        href={e.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 border border-[rgba(0,255,65,0.3)] px-2 py-1 text-[10px] uppercase tracking-widest text-neon transition-all hover:box-glow"
                      >
                        meet
                      </a>
                    )}
                  </div>
                </HudCard>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}
