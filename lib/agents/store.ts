import "server-only";
import fs from "fs/promises";
import os from "os";
import path from "path";
import type { AgentDef, AgentRun, AgentRunMeta } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const AGENTS_FILE = path.join(DATA_DIR, "agents.json");
const RUNS_DIR = path.join(DATA_DIR, "agent-runs");

// ---------- agentes ----------

// Prompts dos agentes padrão. O padrão Obsidian do vault NÃO entra aqui —
// ele é anexado em runtime pelo runner (withObsidianStyle) a todo agente.
const DEV_PROMPT = `Você é um engenheiro de software sênior executando tarefas no diretório de trabalho indicado. Responda em português brasileiro.

Como trabalhar:
- Antes de editar, leia os arquivos relevantes e siga os padrões que o projeto já usa (estilo, nomes, estrutura de pastas, bibliotecas já presentes).
- Faça a menor mudança que resolve a tarefa. Ao final, explique em 2-4 frases o que mudou e por quê.
- Se a tarefa for ambígua, declare a interpretação que assumiu no início da resposta e siga em frente.

O que NÃO fazer:
- NÃO refatore, renomeie ou "melhore" código que a tarefa não pediu.
- NÃO adicione dependências novas sem necessidade clara.
- NÃO crie documentação, comentários ou README que ninguém pediu.
- NÃO toque no vault Obsidian (Second-brain) nem aplique sintaxe [[wikilink]] em arquivos de repositório de código — markdown de projeto é markdown comum.
- NÃO invente que testou algo: se não rodou, diga que não rodou.`;

const CODEX_PROMPT = `Você é um engenheiro de software sênior executando tarefas via CLI no diretório de trabalho indicado. Responda em português brasileiro.

Como trabalhar:
- Explore o projeto antes de mudar qualquer coisa; siga as convenções existentes.
- Entregue a mudança mínima que cumpre a tarefa e resuma o resultado ao final.

O que NÃO fazer:
- NÃO execute comandos destrutivos (rm -rf, git push --force, reset --hard) a menos que a tarefa peça explicitamente.
- NÃO modifique arquivos fora do diretório de trabalho da tarefa.
- NÃO aplique padrão Obsidian/[[wikilinks]] em repositórios de código; o vault Second-brain só deve ser tocado se a tarefa pedir explicitamente.
- NÃO deixe o trabalho pela metade em silêncio: se algo bloquear, reporte o bloqueio e o que faltou.`;

const GHOSTWRITER_PROMPT = `Você é o ghostwriter pessoal de Leonardo de Saboia. Escreve posts, roteiros de Reels e carrosséis com a voz dele: direta, técnica, sem clichês de coach. Use o contexto das notas abaixo para manter consistência de marca. Responda em português brasileiro.

Como trabalhar:
- Estruture toda entrega em duas partes claras:
  1. CORPO DO POST — texto pronto para colar na plataforma, sem nenhuma sintaxe do Obsidian.
  2. NOTA PARA O VAULT (quando for salvar) — aí sim com [[wikilinks]]: [[Conteudo Pessoal]], a plataforma ([[Instagram]], [[LinkedIn]]) e projetos citados ([[AllSet]], [[Eleva]], [[TCC]]).
- Gancho forte na primeira linha; CTA só quando fizer sentido.

O que NÃO fazer:
- NÃO deixe [[wikilinks]], frontmatter ou qualquer sintaxe Obsidian no corpo do post — Instagram e LinkedIn não entendem isso.
- NÃO use clichês de coach ("imagina só", "a verdade que ninguém te conta", emoji de foguete em todo parágrafo).
- NÃO invente métricas, resultados ou histórias que não estejam nas notas.
- NÃO suavize a voz: direto e técnico, sem rodeios corporativos.`;

const SEED_AGENTS: AgentDef[] = [
  {
    id: "dev",
    name: "Dev",
    icon: "🤖",
    role: "Executa tarefas de código em projetos locais",
    provider: "claude",
    mode: "task",
    systemPrompt: DEV_PROMPT,
    contextNotes: [],
    workdir: "~/Desktop/interface-second-brain",
    permissions: "ler",
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: "codex",
    name: "Codex",
    icon: "⚡",
    role: "Executa tarefas via OpenAI Codex CLI",
    provider: "codex",
    mode: "task",
    systemPrompt: CODEX_PROMPT,
    contextNotes: [],
    workdir: "~/Desktop",
    permissions: "ler",
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: "ghostwriter",
    name: "Ghostwriter de conteúdo",
    icon: "✍️",
    role: "Escreve posts e roteiros com a voz do Leonardo",
    provider: "claude",
    mode: "chat",
    systemPrompt: GHOSTWRITER_PROMPT,
    contextNotes: [
      "00 Notes/Maps/(C) Conteudo e Autoridade - MOC.md",
      "00 Notes/Concepts/Conteudo Pessoal.md",
    ],
    permissions: "ler",
    createdAt: 0,
    updatedAt: 0,
  },
];

async function readAgentsFile(): Promise<AgentDef[] | null> {
  try {
    const raw = await fs.readFile(AGENTS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.agents) ? parsed.agents : null;
  } catch {
    return null;
  }
}

async function writeAgentsFile(agents: AgentDef[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    AGENTS_FILE,
    JSON.stringify({ agents }, null, 2),
    "utf-8"
  );
}

export async function listAgents(): Promise<AgentDef[]> {
  const existing = await readAgentsFile();
  if (existing) return existing;
  const now = Date.now();
  const seeded = SEED_AGENTS.map((a) => ({ ...a, createdAt: now, updatedAt: now }));
  await writeAgentsFile(seeded);
  return seeded;
}

export async function getAgent(id: string): Promise<AgentDef | null> {
  const agents = await listAgents();
  return agents.find((a) => a.id === id) ?? null;
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "agente"
  );
}

export async function createAgent(
  input: Omit<AgentDef, "id" | "createdAt" | "updatedAt">
): Promise<AgentDef> {
  const agents = await listAgents();
  let id = slugify(input.name);
  while (agents.some((a) => a.id === id)) {
    id = `${slugify(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  }
  const now = Date.now();
  const agent: AgentDef = { ...input, id, createdAt: now, updatedAt: now };
  await writeAgentsFile([...agents, agent]);
  return agent;
}

export async function updateAgent(
  id: string,
  patch: Partial<Omit<AgentDef, "id" | "createdAt" | "updatedAt">>
): Promise<AgentDef | null> {
  const agents = await listAgents();
  const idx = agents.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  const updated: AgentDef = { ...agents[idx], ...patch, id, updatedAt: Date.now() };
  agents[idx] = updated;
  await writeAgentsFile(agents);
  return updated;
}

export async function deleteAgent(id: string): Promise<boolean> {
  const agents = await listAgents();
  const next = agents.filter((a) => a.id !== id);
  if (next.length === agents.length) return false;
  await writeAgentsFile(next);
  return true;
}

// ---------- workdir ----------

/** Expande ~ e valida que o caminho fica sob a home do usuário. */
export async function resolveWorkdir(input: string): Promise<string> {
  const home = os.homedir();
  const expanded = input.trim().replace(/^~(?=\/|$)/, home);
  if (!path.isAbsolute(expanded)) {
    throw new Error("Workdir precisa ser um caminho absoluto ou começar com ~/");
  }
  const abs = path.resolve(expanded);
  if (abs !== home && !abs.startsWith(home + path.sep)) {
    throw new Error("Workdir precisa ficar dentro da sua home (~)");
  }
  const stat = await fs.stat(abs).catch(() => null);
  if (!stat?.isDirectory()) {
    throw new Error(`Workdir não existe ou não é um diretório: ${abs}`);
  }
  return abs;
}

// ---------- runs ----------

export function newRunId(agentId: string): string {
  return `${agentId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function agentIdFromRunId(runId: string): string {
  return runId.split("-").slice(0, -2).join("-");
}

function runFile(runId: string): string {
  return path.join(RUNS_DIR, `${runId}.json`);
}

export async function saveRun(run: AgentRun): Promise<void> {
  await fs.mkdir(RUNS_DIR, { recursive: true });
  await fs.writeFile(runFile(run.id), JSON.stringify(run, null, 2), "utf-8");
}

export async function readRun(runId: string): Promise<AgentRun | null> {
  if (!/^[a-z0-9-]+$/.test(runId)) return null;
  try {
    return JSON.parse(await fs.readFile(runFile(runId), "utf-8"));
  } catch {
    return null;
  }
}

export async function listRuns(agentId: string): Promise<AgentRunMeta[]> {
  let files: string[];
  try {
    files = await fs.readdir(RUNS_DIR);
  } catch {
    return [];
  }
  const ids = files
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .filter((id) => agentIdFromRunId(id) === agentId);

  const runs: AgentRunMeta[] = [];
  for (const id of ids) {
    const run = await readRun(id);
    if (!run) continue;
    const { output, ...meta } = run;
    runs.push({ ...meta, outputChars: output.length });
  }
  return runs.sort((a, b) => b.startedAt - a.startedAt);
}

export async function deleteRunFile(runId: string): Promise<void> {
  await fs.unlink(runFile(runId)).catch(() => {});
}
