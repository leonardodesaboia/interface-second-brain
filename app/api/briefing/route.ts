import { NextResponse } from "next/server";
import { fetchCalendarRange } from "@/lib/calendar";
import { readPainel } from "@/lib/painel";
import { listFiles } from "@/lib/vault";

export async function GET() {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(startOfToday);
  endOfToday.setDate(endOfToday.getDate() + 1);
  const last24h = now.getTime() - 24 * 60 * 60 * 1000;

  const [calendar, painel, files] = await Promise.all([
    fetchCalendarRange(startOfToday.toISOString(), endOfToday.toISOString()),
    readPainel().catch(() => null),
    listFiles().catch(() => []),
  ]);

  const tarefasPendentes = (painel?.tarefas ?? [])
    .filter((t) => !t.done)
    .map((t) => ({ text: t.text, section: t.section }));

  const notasRecentes = files
    .filter((f) => f.modified >= last24h)
    .sort((a, b) => b.modified - a.modified)
    .slice(0, 5)
    .map((f) => ({ path: f.path, title: f.title, modified: f.modified }));

  return NextResponse.json({
    eventos: calendar.configured && !calendar.error ? calendar.events : [],
    calendarError: calendar.error ?? null,
    foco: painel?.foco ?? null,
    tarefasPendentes,
    bloqueios: painel?.bloqueios?.length ?? 0,
    notasRecentes,
  });
}
