import "server-only";
import { listFiles, writeNote } from "./vault";
import { fetchCalendarRange } from "./calendar";
import { getMetricsHistory } from "./metrics-history";
import { readPainel } from "./painel";
import { completeText } from "./claude";
import { REVIEW_DIR_CANDIDATES } from "./vault-paths";
import { resolveVaultDir } from "./vault-resolve";
import { withObsidianStyle } from "./obsidian-style";

function isoWeek(d: Date): { year: number; week: number } {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { year: date.getUTCFullYear(), week };
}

const REVIEW_SYSTEM = `Você escreve a revisão semanal do Leonardo de Saboia (dev fullstack; projetos: AllSet, Eleva, Conteúdo Pessoal, TCC) a partir dos dados fornecidos.

Formato: markdown puro, em português brasileiro, com as seções:
## Resumo da semana (2-4 frases, tom direto e crítico)
## O que andou (baseado nas notas modificadas e eventos)
## Métricas (evolução de seguidores/engajamento, se houver dados)
## O que não andou (pendências do Painel que continuam abertas; seja honesto)
## Foco sugerido para a próxima semana (3 itens no máximo, acionáveis)

Não invente fatos que não estejam nos dados. Não use frases de preenchimento.`;

export async function generateWeeklyReview(): Promise<{
  path: string;
  content: string;
}> {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [files, calendar, history, painel] = await Promise.all([
    listFiles().catch(() => []),
    fetchCalendarRange(weekAgo.toISOString(), now.toISOString()),
    getMetricsHistory().catch(() => []),
    readPainel().catch(() => null),
  ]);

  const notas = files
    .filter((f) => f.modified >= weekAgo.getTime())
    .slice(0, 40)
    .map((f) => `- ${f.path}`)
    .join("\n");

  const eventos =
    calendar.configured && !calendar.error
      ? calendar.events
          .map(
            (e) =>
              `- ${e.title} (${new Date(e.start).toLocaleString("pt-BR")})`
          )
          .join("\n")
      : "(calendário indisponível)";

  const weekHistory = history.filter(
    (s) => new Date(`${s.date}T12:00:00`) >= weekAgo
  );
  const metricas =
    weekHistory.length > 0
      ? weekHistory
          .map(
            (s) =>
              `- ${s.date}: ${s.igFollowers ?? "?"} seguidores IG, engajamento médio ${s.igAvgEngagement ?? "?"}%`
          )
          .join("\n")
      : "(sem snapshots de métricas nesta semana)";

  const pendencias = (painel?.tarefas ?? [])
    .filter((t) => !t.done)
    .map((t) => `- [${t.section}] ${t.text}`)
    .join("\n");
  const bloqueios = (painel?.bloqueios ?? [])
    .map((b) => `- ${b.bloqueio} (${b.frente}) → próxima ação: ${b.proximaAcao}`)
    .join("\n");

  const periodo = `${weekAgo.toLocaleDateString("pt-BR")} a ${now.toLocaleDateString("pt-BR")}`;

  const prompt = `Gere a revisão semanal do período ${periodo}.

## Dados coletados

### Notas modificadas na semana (${files.filter((f) => f.modified >= weekAgo.getTime()).length})
${notas || "(nenhuma)"}

### Eventos da agenda na semana
${eventos || "(nenhum)"}

### Snapshots de métricas sociais
${metricas}

### Painel de Execução — foco da semana
${painel?.foco ?? "(sem foco definido)"}

### Pendências abertas no Painel
${pendencias || "(nenhuma)"}

### Bloqueios
${bloqueios || "(nenhum)"}`;

  const body = await completeText(prompt, withObsidianStyle(REVIEW_SYSTEM));

  const { year, week } = isoWeek(now);
  const id = `${year}-W${String(week).padStart(2, "0")}`;
  const content = `---
type: review
week: ${id}
generated: ${now.toISOString()}
tags:
  - review
  - semanal
---

# Review ${id} (${periodo})

${body}
`;

  const reviewDir = await resolveVaultDir(REVIEW_DIR_CANDIDATES);
  const path = await writeNote(`${reviewDir}/(C) Review ${id}.md`, content);
  return { path, content };
}
