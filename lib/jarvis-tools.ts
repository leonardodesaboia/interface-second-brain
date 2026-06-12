import "server-only";
import { z } from "zod";
import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { fetchCalendarRange, createCalendarEvent } from "./calendar";
import { searchVault, readNote, readRaw, writeNote, resolveNote } from "./vault";
import { NEW_NOTE_FOLDER } from "./vault-paths";
import { PAINEL_PATH } from "./painel";
import { getAgent, listAgents, listRuns, readRun } from "./agents/store";
import {
  activeRunByAgent,
  getActiveRun,
  startRun,
  waitForRun,
} from "./agents/runner";
import type { AgentRun } from "./agents/types";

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

const criarNota = tool(
  "criar_nota",
  `Cria uma nota nova no vault Obsidian, em "${NEW_NOTE_FOLDER}". Use quando o Leonardo pedir para anotar uma ideia, insight, aprendizado ou qualquer informação que mereça nota própria (para tarefas/pendências use adicionar_tarefa). O conteúdo DEVE seguir o padrão Obsidian do vault: pelo menos 1 [[wikilink]] conectando a nota ao grafo.`,
  {
    titulo: z
      .string()
      .describe(
        "Título da nota (vira o nome do arquivo; sem acentos, seguindo a convenção do vault)"
      ),
    conteudo: z
      .string()
      .describe(
        "Corpo da nota em markdown, já com [[wikilinks]] no padrão do vault (pelo menos 1)"
      ),
    tags: z
      .array(z.string())
      .optional()
      .describe("Tags para o frontmatter (ex.: ['ideia', 'conteudo'])"),
  },
  async ({ titulo, conteudo, tags }) => {
    const safeTitle = titulo.replace(/[/\\:|#^\[\]]/g, "-").trim();
    if (!safeTitle) return ok("Título inválido.");

    if (!/\[\[[^\]]+\]\]/.test(conteudo)) {
      return ok(
        "Nota NÃO criada: o conteúdo não tem nenhum [[wikilink]] e ficaria órfã no grafo. Adicione pelo menos 1 link (ex.: o projeto ou área relacionada) e tente de novo."
      );
    }

    const existing = await resolveNote(safeTitle).catch(() => null);
    if (existing) {
      return ok(
        `Já existe uma nota "${existing.path}" com esse nome. Escolha outro título ou edite a existente.`
      );
    }

    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Fortaleza",
    });
    const fmLines = ["---", "type: nota", `created: ${today}`];
    if (tags && tags.length > 0) {
      fmLines.push("tags:", ...tags.map((t) => `  - ${t}`));
    }
    fmLines.push("---");

    const content = `${fmLines.join("\n")}\n\n# ${safeTitle}\n\n${conteudo.trim()}\n`;
    const saved = await writeNote(`${NEW_NOTE_FOLDER}/${safeTitle}.md`, content);
    return ok(`Nota criada: ${saved}`);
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

// ---------- orquestração da Central de Agentes ----------

const OUTPUT_TAIL = 6000;

function describeRun(run: AgentRun): string {
  const dur = Math.round(((run.finishedAt ?? Date.now()) - run.startedAt) / 1000);
  const output =
    run.output.length > OUTPUT_TAIL
      ? `…(output truncado)…\n${run.output.slice(-OUTPUT_TAIL)}`
      : run.output || "(sem output)";
  return [
    `Run ${run.id} — agente "${run.agentId}" (${run.mode})`,
    `Status: ${run.status} | duração: ${dur}s${run.error ? ` | erro: ${run.error}` : ""}`,
    "",
    output,
  ].join("\n");
}

const listarAgentes = tool(
  "listar_agentes",
  "Lista os agentes configurados na Central de Agentes (página /agents): id, função, provedor, modo e status atual. Use antes de delegar trabalho.",
  {},
  async () => {
    const agents = await listAgents();
    if (agents.length === 0) return ok("Nenhum agente configurado em /agents.");
    const lines = agents.map((a) => {
      const activeRun = activeRunByAgent(a.id);
      return `- ${a.id} | ${a.icon} ${a.name} | ${a.role || "sem função definida"} | ${a.provider}/${a.mode} | permissões: ${a.permissions}${a.workdir ? ` | workdir: ${a.workdir}` : ""} | ${activeRun ? `EXECUTANDO (run ${activeRun.id})` : "ocioso"}`;
    });
    return ok(lines.join("\n"));
  }
);

const delegarParaAgente = tool(
  "delegar_para_agente",
  "Delega trabalho a um agente da Central de Agentes. Agentes de chat respondem texto; agentes de task executam no filesystem (workdir/permissões já configurados). Espera o resultado por até aguardar_segundos; se não terminar a tempo, retorna o run_id para consultar depois com resultado_de_agente.",
  {
    agente: z.string().describe("id do agente (veja listar_agentes)"),
    instrucao: z.string().describe("Instrução/tarefa completa para o agente"),
    modo: z
      .enum(["chat", "task"])
      .optional()
      .describe("Só necessário se o agente for modo 'both'"),
    aguardar_segundos: z
      .number()
      .int()
      .min(0)
      .max(480)
      .optional()
      .describe("Quanto esperar pelo resultado (padrão 90; 0 = não esperar)"),
  },
  async ({ agente, instrucao, modo, aguardar_segundos }) => {
    const agent = await getAgent(agente);
    if (!agent) {
      return ok(`Agente "${agente}" não existe. Use listar_agentes para ver os ids.`);
    }
    const mode = agent.mode === "both" ? (modo ?? "task") : agent.mode;
    if (modo && agent.mode !== "both" && modo !== agent.mode) {
      return ok(`O agente "${agente}" só suporta modo ${agent.mode}.`);
    }
    const busy = activeRunByAgent(agent.id);
    if (busy) {
      return ok(
        `O agente "${agente}" já está executando a run ${busy.id}. Consulte com resultado_de_agente ou aguarde.`
      );
    }

    let run: AgentRun;
    try {
      run = await startRun(
        agent,
        mode === "chat"
          ? { mode: "chat", message: instrucao, history: [] }
          : { mode: "task", prompt: instrucao }
      );
    } catch (e) {
      return ok(`Falha ao despachar: ${e instanceof Error ? e.message : e}`);
    }

    const waitMs = (aguardar_segundos ?? 90) * 1000;
    if (waitMs === 0) {
      return ok(
        `Run ${run.id} despachada para "${agente}" (${mode}). Consulte o resultado com resultado_de_agente ou na página /agents.`
      );
    }
    const result = (await waitForRun(run.id, waitMs)) ?? run;
    if (result.status === "running" || result.status === "queued") {
      return ok(
        `Run ${run.id} ainda em execução após ${waitMs / 1000}s. Consulte depois com resultado_de_agente (run_id: ${run.id}) ou acompanhe em /agents.`
      );
    }
    return ok(describeRun(result));
  }
);

const resultadoDeAgente = tool(
  "resultado_de_agente",
  "Consulta o status e o output de uma run da Central de Agentes — por run_id ou pela run mais recente de um agente.",
  {
    run_id: z.string().optional().describe("id da run (retornado por delegar_para_agente)"),
    agente: z
      .string()
      .optional()
      .describe("id do agente — usa a run mais recente dele"),
  },
  async ({ run_id, agente }) => {
    let run: AgentRun | null = null;
    if (run_id) {
      run = getActiveRun(run_id) ?? (await readRun(run_id));
    } else if (agente) {
      run = activeRunByAgent(agente);
      if (!run) {
        const latest = (await listRuns(agente))[0];
        run = latest ? await readRun(latest.id) : null;
      }
    } else {
      return ok("Informe run_id ou agente.");
    }
    if (!run) return ok("Run não encontrada.");
    return ok(describeRun(run));
  }
);

export const jarvisMcpServer = createSdkMcpServer({
  name: "jarvis",
  version: "1.0.0",
  instructions:
    "Ferramentas do segundo cérebro do Leonardo: agenda (Google Calendar) e vault Obsidian.",
  tools: [
    listarEventos,
    criarEvento,
    buscarNotas,
    lerNota,
    criarNota,
    adicionarTarefa,
    listarAgentes,
    delegarParaAgente,
    resultadoDeAgente,
  ],
});

export const JARVIS_TOOL_NAMES = [
  "mcp__jarvis__listar_eventos",
  "mcp__jarvis__criar_evento",
  "mcp__jarvis__buscar_notas",
  "mcp__jarvis__ler_nota",
  "mcp__jarvis__criar_nota",
  "mcp__jarvis__adicionar_tarefa",
  "mcp__jarvis__listar_agentes",
  "mcp__jarvis__delegar_para_agente",
  "mcp__jarvis__resultado_de_agente",
];
