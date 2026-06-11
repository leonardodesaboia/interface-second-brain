import "server-only";
import { z } from "zod";
import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { fetchCalendarRange, createCalendarEvent } from "./calendar";
import { searchVault, readNote, readRaw, writeNote } from "./vault";
import { PAINEL_PATH } from "./painel";

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

const listarEventos = tool(
  "listar_eventos",
  "Lista eventos do Google Calendar do Leonardo num intervalo de datas. Use quando ele perguntar sobre agenda, compromissos, reuniões ou disponibilidade.",
  {
    de: z
      .string()
      .describe("Data inicial no formato YYYY-MM-DD (inclusive)"),
    ate: z.string().describe("Data final no formato YYYY-MM-DD (inclusive)"),
  },
  async ({ de, ate }) => {
    const from = new Date(`${de}T00:00:00`).toISOString();
    const to = new Date(`${ate}T23:59:59`).toISOString();
    const result = await fetchCalendarRange(from, to);
    if (!result.configured) return ok("Google Calendar não está configurado.");
    if (result.error) return ok(`Erro no Google Calendar: ${result.error}`);
    if (result.events.length === 0)
      return ok(`Nenhum evento entre ${de} e ${ate}.`);
    const lines = result.events.map((e) => {
      const when = e.allDay
        ? `${e.start} (dia todo)`
        : `${new Date(e.start).toLocaleString("pt-BR")} — ${new Date(
            e.end
          ).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
      return `- ${e.title} | ${when}${e.location ? ` | ${e.location}` : ""}${
        e.meetLink ? ` | Meet: ${e.meetLink}` : ""
      }`;
    });
    return ok(lines.join("\n"));
  }
);

const criarEvento = tool(
  "criar_evento",
  "Cria um evento no Google Calendar do Leonardo. Use quando ele pedir para marcar, agendar ou criar um compromisso/reunião. Confirme título e horário antes se estiverem ambíguos.",
  {
    titulo: z.string().describe("Título do evento"),
    data: z.string().describe("Data do evento no formato YYYY-MM-DD"),
    hora_inicio: z
      .string()
      .optional()
      .describe("Hora de início HH:MM (omitir se dia todo)"),
    hora_fim: z
      .string()
      .optional()
      .describe("Hora de fim HH:MM (padrão: 1h após o início)"),
    dia_todo: z.boolean().optional().describe("Evento de dia inteiro"),
    local: z.string().optional().describe("Local do evento"),
    descricao: z.string().optional().describe("Descrição do evento"),
  },
  async ({ titulo, data, hora_inicio, hora_fim, dia_todo, local, descricao }) => {
    const allDay = !!dia_todo || !hora_inicio;
    let start: string;
    let end: string;
    if (allDay) {
      start = data;
      end = data;
    } else {
      start = new Date(`${data}T${hora_inicio}`).toISOString();
      const endTime =
        hora_fim ??
        `${String(Number(hora_inicio!.split(":")[0]) + 1).padStart(2, "0")}:${
          hora_inicio!.split(":")[1]
        }`;
      end = new Date(`${data}T${endTime}`).toISOString();
    }
    const result = await createCalendarEvent({
      title: titulo,
      description: descricao,
      location: local,
      allDay,
      start,
      end,
    });
    return ok(
      result.ok
        ? `Evento "${titulo}" criado em ${data}${allDay ? " (dia todo)" : ` às ${hora_inicio}`}.`
        : `Falha ao criar evento: ${result.error}`
    );
  }
);

const buscarNotas = tool(
  "buscar_notas",
  "Busca notas no vault Obsidian do Leonardo por palavras-chave. Retorna caminhos e trechos. Use para encontrar notas sobre um assunto antes de ler com ler_nota.",
  {
    termo: z.string().describe("Palavras-chave da busca"),
  },
  async ({ termo }) => {
    const results = await searchVault(termo, 10).catch(() => []);
    if (results.length === 0) return ok(`Nada encontrado para "${termo}".`);
    return ok(
      results
        .map((r) => `- ${r.path}${r.excerpt ? `\n  ${r.excerpt}` : ""}`)
        .join("\n")
    );
  }
);

const lerNota = tool(
  "ler_nota",
  "Lê o conteúdo completo de uma nota do vault pelo caminho (ex.: '00 Notes/Maps/(C) Painel de Execucao.md').",
  {
    caminho: z.string().describe("Caminho da nota dentro do vault"),
  },
  async ({ caminho }) => {
    const note = await readNote(caminho).catch(() => null);
    if (!note) return ok(`Nota não encontrada: ${caminho}`);
    return ok(`# ${note.path}\n\n${note.content.slice(0, 12000)}`);
  }
);

const adicionarTarefa = tool(
  "adicionar_tarefa",
  "Adiciona uma tarefa (checkbox) ao Painel de Execução do Leonardo no vault. Use quando ele pedir para anotar uma tarefa, lembrete ou pendência.",
  {
    texto: z.string().describe("Texto da tarefa"),
    secao: z
      .string()
      .optional()
      .describe(
        "Nome (ou parte) do título da seção onde inserir. Padrão: primeira seção de tarefas do painel."
      ),
  },
  async ({ texto, secao }) => {
    const raw = await readRaw(PAINEL_PATH);
    if (raw === null) return ok("Painel de Execução não encontrado no vault.");

    const lines = raw.split("\n");
    const isTaskSection = (title: string) =>
      secao
        ? title.toLowerCase().includes(secao.toLowerCase())
        : /resultado|acoes|ações|hoje/i.test(title);

    // encontra a última linha de checkbox dentro da seção alvo
    let insertAt = -1;
    let inTarget = false;
    let targetTitle = "";
    for (let i = 0; i < lines.length; i++) {
      const h = lines[i].match(/^#{2,3}\s+(.*)/);
      if (h) {
        if (inTarget) break; // saiu da seção alvo
        inTarget = isTaskSection(h[1].trim());
        if (inTarget) {
          targetTitle = h[1].trim();
          insertAt = i; // pelo menos logo após o heading
        }
        continue;
      }
      if (inTarget && /^\s*-\s*\[( |x|X)\]/.test(lines[i])) insertAt = i;
    }

    if (insertAt === -1) {
      return ok(
        secao
          ? `Seção "${secao}" não encontrada no Painel de Execução.`
          : "Nenhuma seção de tarefas encontrada no Painel de Execução."
      );
    }

    lines.splice(insertAt + 1, 0, `- [ ] ${texto}`);
    await writeNote(PAINEL_PATH, lines.join("\n"));
    return ok(`Tarefa "${texto}" adicionada à seção "${targetTitle}" do Painel.`);
  }
);

export const jarvisMcpServer = createSdkMcpServer({
  name: "jarvis",
  version: "1.0.0",
  instructions:
    "Ferramentas do segundo cérebro do Leonardo: agenda (Google Calendar) e vault Obsidian.",
  tools: [listarEventos, criarEvento, buscarNotas, lerNota, adicionarTarefa],
});

export const JARVIS_TOOL_NAMES = [
  "mcp__jarvis__listar_eventos",
  "mcp__jarvis__criar_evento",
  "mcp__jarvis__buscar_notas",
  "mcp__jarvis__ler_nota",
  "mcp__jarvis__adicionar_tarefa",
];
