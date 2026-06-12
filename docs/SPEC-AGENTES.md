# Spec — Central de Agentes (Mission Control)

> Documento de design da feature de multi-agentes do JARVIS. Inclui ao final o **prompt de implementação** pronto para ser dado a um agente (Claude Code, Codex ou outro).
>
> Decisões já tomadas com o Leonardo (11/06/2026):
> - Agentes são **os dois tipos**: chats com papéis/personas E CLIs executando tarefas reais na máquina.
> - Orquestração **manual**: o Leonardo comanda por uma tela ("interface superior"); os agentes são os "inferiores". Orquestração automática pelo JARVIS pode vir depois.
> - Cada agente tem **contexto próprio e prompt padrão (system prompt) próprio**, configuráveis na interface.

---

## 1. Visão

Uma página **`/agents`** no JARVIS onde o Leonardo:

1. **Cria e configura agentes** — cada um com nome, função, provedor (Claude, Codex, ...), prompt padrão e contexto próprio.
2. **Despacha trabalho** — abre um chat com qualquer agente ou manda uma tarefa para um CLI executar num diretório da máquina.
3. **Acompanha tudo em paralelo** — vê o status de cada agente (ocioso / pensando / executando), o output em tempo real e o histórico de execuções.

O usuário é o orquestrador. A tela é o quartel-general.

---

## 2. Conceitos

### Agente
Definição persistida (criada/editada na UI) com:

| Campo | Descrição |
|---|---|
| `id` | slug único (ex.: `dev-allset`) |
| `name` | nome de exibição (ex.: "Dev AllSet") |
| `emoji/icon` | identidade visual no grid |
| `role` | função em 1 linha (ex.: "refatora e testa o backend da AllSet") |
| `provider` | `claude` \| `codex` (extensível: `gemini`, `openrouter`...) |
| `model` | opcional; modelo específico do provedor |
| `mode` | `chat` (conversa) \| `task` (executa no filesystem) \| `both` |
| `systemPrompt` | prompt padrão do agente — sempre enviado |
| `contextNotes` | caminhos de notas do vault injetadas como contexto (reusa `lib/vault.ts`) |
| `workdir` | diretório de trabalho para modo task (ex.: `~/Desktop/allset`) |
| `permissions` | task: nível de autonomia (só ler / editar / editar+rodar comandos) |

Armazenamento: `data/agents.json` (fora do git, padrão do projeto).

### Run (execução)
Cada interação dispara um *run*: `{ id, agentId, mode, prompt, status: queued|running|done|error, output (stream), startedAt, finishedAt, costInfo? }`. Histórico persistido em `data/agent-runs/` (1 JSON por run, com output completo).

---

## 3. Provedores (adapters)

Camada `lib/agents/providers/` com interface única:

```ts
interface AgentProvider {
  chat(opts: { systemPrompt, context, history, message }): AsyncGenerator<string>;
  task(opts: { systemPrompt, prompt, workdir, permissions }): AsyncGenerator<TaskEvent>;
}
```

### Claude (`providers/claude.ts`)
- **Chat**: Claude Agent SDK (`query()`) — mesma via por assinatura já usada no `lib/claude.ts` (não paga por token). `systemPrompt` + contexto do vault.
- **Task**: Agent SDK com `cwd` apontando pro `workdir` do agente e `allowedTools` conforme `permissions` (ex.: só `Read/Grep/Glob`, ou + `Edit/Write`, ou + `Bash`). O SDK já roda Claude Code programaticamente.

### Codex (`providers/codex.ts`)
- **Verificado na máquina**: `codex-cli 0.139.0` instalado e logado (`~/.codex/auth.json`).
- **Task**: spawn de `codex exec "<prompt>"` com `cwd` no `workdir`; flags de sandbox/aprovação conforme `permissions` (ex.: `--sandbox read-only` vs `workspace-write`); stdout streamado como output.
- **Chat**: `codex exec` sem workdir relevante, prompt = systemPrompt + histórico + mensagem (stateless por chamada, como o chat atual do JARVIS faz).

### Extensão futura
Novo provedor = novo arquivo implementando a interface (Gemini CLI, OpenRouter via API etc.). A UI lista provedores disponíveis dinamicamente (checando binário no PATH / chave no env).

---

## 4. API (Next.js route handlers)

| Rota | Método | Função |
|---|---|---|
| `/api/agents` | GET | lista agentes configurados |
| `/api/agents` | POST | cria agente |
| `/api/agents/[id]` | PATCH / DELETE | edita / remove agente |
| `/api/agents/[id]/chat` | POST | mensagem de chat → SSE stream (mesmo formato do `/api/chat`) |
| `/api/agents/[id]/task` | POST | dispara task → SSE stream de output |
| `/api/agents/[id]/runs` | GET | histórico de runs do agente |
| `/api/agents/runs/[runId]` | GET / DELETE | detalhe (output completo) / cancelar run em andamento |

Tasks longas: o processo roda no servidor (spawn) e o stream SSE pode ser reconectado lendo o arquivo do run (output é appendado em disco conforme chega).

---

## 5. UI — página `/agents`

Estética HUD existente (HudCard, NeonButton, GlitchText, verde neon).

```
┌─ AGENTS ─────────────────────────────────────── [+ novo agente] ┐
│                                                                  │
│  ┌─ grid de cards (1 por agente) ─────────────────────────────┐  │
│  │  🤖 Dev AllSet        ⚡ Codex Refactor      ✍ Ghostwriter  │  │
│  │  claude · task         codex · task          claude · chat  │  │
│  │  ● executando…         ● ocioso              ● ocioso       │  │
│  │  [resumo do run]       [última run 2h atrás] [abrir chat]   │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌─ painel do agente selecionado ─────────────────────────────┐  │
│  │  [aba CHAT]  [aba TASK]  [aba RUNS]  [aba CONFIG]           │  │
│  │  CHAT: conversa estilo /chat, com o prompt padrão do agente │  │
│  │  TASK: textarea do pedido + workdir + botão ▸ executar;     │  │
│  │        output ao vivo em "terminal" (monospace, autoscroll) │  │
│  │  RUNS: histórico com status/duração; clique abre output    │  │
│  │  CONFIG: formulário dos campos da seção 2                  │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

- Sidebar: novo item `AGENTS` (ícone ⬢).
- Vários agentes podem ter runs simultâneas; o card mostra status ao vivo (poll leve ou SSE).
- Agentes seed na primeira execução (exemplos editáveis): "Dev" (claude/task), "Codex" (codex/task), "Ghostwriter de conteúdo" (claude/chat com contexto das notas de Conteúdo Pessoal).

---

## 6. Segurança e limites

- **Permissões por agente**: modo task tem 3 níveis — `ler` (read-only), `editar` (sem comandos), `total` (com comandos). Default: `ler`. UI deixa claro o nível antes de executar.
- `workdir` restrito a caminhos sob `~/` e validado (sem `..`).
- Tasks têm timeout configurável (default 10 min) e botão **cancelar** (kill do processo).
- Nada de chaves novas: Claude usa a assinatura local; Codex usa o login local existente.
- `data/agents.json` e `data/agent-runs/` ficam fora do git (pasta `/data/` já está no `.gitignore`).

---

## 7. Fases de implementação

1. **Fase 1 — núcleo**: tipos + storage de agentes, adapter Claude (chat + task), API CRUD + chat/task SSE, página `/agents` com grid, painel com abas CHAT/TASK/CONFIG, seed de exemplos.
2. **Fase 2 — Codex**: adapter `codex exec` com sandbox por permissão, detecção de CLI disponível.
3. **Fase 3 — runs**: persistência de histórico, aba RUNS, reconexão de stream, cancelamento.
4. **Futuro (fora do escopo agora)**: JARVIS orquestrador (o chat principal ganha tool `delegar_para_agente`), agendamento de tasks recorrentes, novos provedores.

---

## 8. Prompt de implementação

> Copie o bloco abaixo e dê para o agente que vai implementar (ou peça aqui mesmo "implemente a fase 1 da SPEC-AGENTES").

```
Implemente a feature "Central de Agentes" descrita em docs/SPEC-AGENTES.md neste projeto
(interface-second-brain — Next.js 16 App Router, TypeScript, Tailwind, estética HUD verde-neon).

Contexto do projeto que você DEVE reaproveitar:
- lib/claude.ts: chat via Claude Agent SDK por assinatura (query() de @anthropic-ai/claude-agent-sdk);
  siga o mesmo padrão de autenticação (ANTHROPIC_API_KEY vazio = assinatura) e de streaming SSE
  usado em app/api/chat/route.ts.
- lib/vault.ts: leitura de notas do vault Obsidian (para contextNotes dos agentes).
- Componentes de UI: components/ui/{HudCard,NeonButton,GlitchText}.tsx e o padrão visual das
  páginas em app/(jarvis)/*/page.tsx (header com GlitchText, cards com borda rgba(0,255,65,...)).
- Sidebar: components/layout/Sidebar.tsx (adicionar item AGENTS, ícone ⬢).
- Dados locais ficam em data/ (já no .gitignore).
- A máquina tem `claude` (Agent SDK já no package.json) e `codex` (codex-cli 0.139.0, logado;
  modo não-interativo: `codex exec "<prompt>"`, flags --sandbox read-only|workspace-write).

Implemente NA ORDEM, validando cada fase antes da seguinte (npx tsc --noEmit + teste via curl):

FASE 1 (núcleo, provider Claude):
1. lib/agents/types.ts — interfaces AgentDef, AgentRun, TaskEvent e AgentProvider exatamente
   como na seção 2 e 3 da spec.
2. lib/agents/store.ts — CRUD de agentes em data/agents.json + seed inicial (3 agentes exemplo
   da seção 5). Runs em data/agent-runs/<runId>.json com output appendado.
3. lib/agents/providers/claude.ts — chat() e task() via Agent SDK; task usa cwd=workdir e
   allowedTools por nível de permissão (ler: Read/Grep/Glob; editar: +Edit/Write; total: +Bash).
4. Rotas da seção 4 com SSE no formato data: {"text": ...} igual ao /api/chat.
5. app/(jarvis)/agents/page.tsx — grid de cards + painel com abas CHAT/TASK/CONFIG conforme
   wireframe da seção 5. Status ao vivo por polling de /api/agents (intervalo 5s).
6. Item AGENTS na sidebar.

FASE 2 (Codex): lib/agents/providers/codex.ts com spawn de codex exec (node:child_process),
cwd=workdir, --sandbox conforme permissão, stdout/stderr streamados; detecção de disponibilidade
(which codex) exposta em GET /api/agents como providers: [...].

FASE 3 (runs): aba RUNS no painel (lista de runs com status/duração), GET do output completo,
DELETE para cancelar (kill do processo em andamento), timeout de 10 min por task.

Regras:
- Segurança da seção 6 é obrigatória (validação de workdir, default read-only, timeout, cancelar).
- Português brasileiro na UI. Sem dependências novas além do que já há no package.json
  (zod disponível). Sem comentários óbvios no código.
- Ao final de cada fase, reporte o que foi testado e como.
```

---

## 9. Status

- [x] Fase 1 — núcleo (Claude)
- [x] Fase 2 — Codex
- [x] Fase 3 — histórico de runs
- [x] JARVIS orquestrador (tools listar_agentes / delegar_para_agente / resultado_de_agente no chat principal)
