# JARVIS Second Brain — Documentação Técnica Completa

> Documentação detalhada da implementação do JARVIS Second Brain Web Visualizer, construído a partir do spec `(C) Prompt - JARVIS Second Brain Web Visualizer.md`.
>
> **Data de implementação:** 2026-06-10
> **Vault alvo:** `/home/leonardodesaboia/Desktop/Second-brain` (263 arquivos `.md` no momento da implementação)

---

## Índice

1. [Visão Geral](#1-visão-geral)
2. [Stack Técnica e Versões](#2-stack-técnica-e-versões)
3. [Arquitetura](#3-arquitetura)
4. [Estrutura de Arquivos](#4-estrutura-de-arquivos)
5. [Backend — Camada de Dados do Vault](#5-backend--camada-de-dados-do-vault)
6. [Backend — Route Handlers (API)](#6-backend--route-handlers-api)
7. [Integração com IA (Claude)](#7-integração-com-ia-claude)
8. [Frontend — Sistema Visual](#8-frontend--sistema-visual)
9. [Frontend — Páginas](#9-frontend--páginas)
10. [Frontend — Componentes](#10-frontend--componentes)
11. [Hooks Customizados](#11-hooks-customizados)
12. [Estado Global (Zustand)](#12-estado-global-zustand)
13. [Funcionalidades de Voz](#13-funcionalidades-de-voz)
14. [Segurança](#14-segurança)
15. [Performance e Cache](#15-performance-e-cache)
16. [Graceful Degradation](#16-graceful-degradation)
17. [Configuração e Ambiente](#17-configuração-e-ambiente)
18. [Verificação Realizada](#18-verificação-realizada)
19. [Decisões de Implementação](#19-decisões-de-implementação)
20. [Limitações Conhecidas e Próximos Passos](#20-limitações-conhecidas-e-próximos-passos)

---

## 1. Visão Geral

Aplicação web **local** (roda apenas em `localhost:3000`) que funciona como interface visual e inteligente para um vault Obsidian. Estética matrix/hacker: fundo preto, verde neon `#00ff41`, fonte monospace (JetBrains Mono), scanlines, efeitos glitch e bordas HUD.

Princípios da arquitetura:

- **Um único processo** — backend e frontend no mesmo projeto Next.js (App Router). Não há servidor separado.
- **Sem banco de dados** — o vault Obsidian É o banco. Toda leitura é via `fs/promises`; toda escrita persiste diretamente nos arquivos `.md`.
- **O vault é a fonte de verdade** — a aplicação nunca duplica dados; um cache em memória é invalidado automaticamente quando qualquer arquivo muda (watcher `chokidar`).
- **Degradação graciosa** — cada integração externa (Claude, ElevenLabs, Instagram, TikTok) é opcional; a ausência de uma chave nunca quebra a aplicação, apenas desativa a seção correspondente com instruções de configuração.

---

## 2. Stack Técnica e Versões

| Camada | Tecnologia | Versão instalada | Função |
|---|---|---|---|
| Framework | Next.js (App Router) | 16.2.9 | SSR, rotas, route handlers |
| Linguagem | TypeScript | ^5 | Tipagem em todo o projeto |
| Estilos | Tailwind CSS | v4 (`@tailwindcss/postcss`) | Tema neon via `@theme` |
| Animações | framer-motion | 12.40.0 | Transições, micro-interações, stagger |
| Estado global | zustand | (latest) | Store com persist em `sessionStorage` |
| Frontmatter | gray-matter | (latest) | Parse YAML dos `.md` |
| Markdown | remark + remark-gfm + remark-html + unified | (latest) | Preview renderizado (com sanitização) |
| IA | @anthropic-ai/sdk | 0.104.1 | Chat com streaming |
| Grafo 3D | react-force-graph-3d + three | 1.29.1 / 0.184.0 | Visualização force-directed |
| Editor | @uiw/react-codemirror + @codemirror/lang-markdown + lang-yaml + autocomplete | 4.25.10 | Editor com syntax highlight |
| Gráficos | recharts | 3.8.1 | Linhas com tema neon |
| Watcher | chokidar | (latest) | Invalidação de cache do vault |
| Fonte | JetBrains Mono via `next/font/google` | — | Monospace global |
| Voz (STT) | Web Speech API nativa | — | Sem dependência externa |
| Voz (TTS) | ElevenLabs API + `speechSynthesis` | — | Proxy server-side + fallback |

Node.js v22.18.0 / npm 11.12.1.

---

## 3. Arquitetura

```
┌────────────────────────── Next.js (localhost:3000) ──────────────────────────┐
│                                                                              │
│  FRONTEND (React, client components)          BACKEND (Route Handlers)      │
│  ┌──────────────────────────────────┐         ┌──────────────────────────┐  │
│  │ /dashboard  /chat  /graph        │  fetch  │ /api/vault   /api/graph  │  │
│  │ /explorer   /editor  /projects   │ ──────► │ /api/search  /api/painel │  │
│  │ /metrics    + BootScreen         │         │ /api/chat (SSE)          │  │
│  │                                  │         │ /api/tts  /api/social/*  │  │
│  │ Zustand (booted, voice, chat)    │         │ /api/health /api/projects│  │
│  └──────────────────────────────────┘         └────────────┬─────────────┘  │
│                                                            │                │
│                                               ┌────────────▼─────────────┐  │
│                                               │ lib/vault.ts (cache +    │  │
│                                               │ chokidar)  lib/graph.ts  │  │
│                                               │ lib/painel.ts            │  │
│                                               │ lib/claude.ts lib/social │  │
│                                               └────────────┬─────────────┘  │
└────────────────────────────────────────────────────────────┼────────────────┘
                                                             │ fs/promises
                              ┌──────────────────────────────▼──┐
                              │  Vault Obsidian (VAULT_PATH)    │
                              │  ~/Desktop/Second-brain/*.md    │
                              └─────────────────────────────────┘

         APIs externas (todas opcionais, chamadas só do servidor):
         Anthropic Claude · ElevenLabs · Instagram Graph API · TikTok API
```

### Fluxos principais

**Leitura do vault:** página → `fetch /api/vault` → `lib/vault.ts` → cache em memória (carregado uma vez, walk recursivo) → JSON.

**Escrita (editor / checkbox do painel):** UI → `PUT /api/vault/[...slug]` ou `POST /api/painel` → validação de path → `fs.writeFile` no `.md` → chokidar detecta → cache invalidado → próxima leitura reflete a mudança.

**Chat com IA:** UI → `POST /api/chat` → `lib/claude.ts` monta contexto (notas fixas + busca por keywords) → `client.messages.stream()` → eventos `text_delta` convertidos em SSE (`data: {"text":...}`) → `useChat` lê o `ReadableStream` e acumula no estado → texto aparece caractere a caractere.

---

## 4. Estrutura de Arquivos

```
interface-second-brain/
├── app/
│   ├── layout.tsx                    # Layout raiz: JetBrains Mono, scanlines, tema
│   ├── page.tsx                      # Boot screen (1ª visita da sessão) ou redirect
│   ├── globals.css                   # Tema neon, scanlines, glitch, cursor, HUD, md-preview
│   ├── (jarvis)/                     # Route group com layout compartilhado
│   │   ├── layout.tsx                # Sidebar + área principal + StatusBar + transições
│   │   ├── dashboard/page.tsx        # Painel de Execução
│   │   ├── chat/page.tsx             # Chat JARVIS
│   │   ├── graph/page.tsx            # Grafo 3D
│   │   ├── explorer/page.tsx         # Explorador de notas
│   │   ├── editor/[...slug]/page.tsx # Editor (e /editor/novo = nova nota)
│   │   ├── projects/page.tsx         # Dashboard de projetos
│   │   └── metrics/page.tsx          # Métricas sociais
│   └── api/
│       ├── vault/route.ts            # GET lista
│       ├── vault/[...slug]/route.ts  # GET nota | PUT salvar
│       ├── graph/route.ts            # GET nós + arestas
│       ├── search/route.ts           # GET busca full-text | ?tags=1 lista tags
│       ├── painel/route.ts           # GET painel parseado | POST toggle checkbox
│       ├── projects/route.ts         # GET projetos (CLAUDE.md + notas recentes)
│       ├── chat/route.ts             # POST streaming SSE com Claude
│       ├── tts/route.ts              # POST proxy ElevenLabs (audio/mpeg)
│       ├── social/instagram/route.ts # GET métricas Instagram
│       ├── social/tiktok/route.ts    # GET métricas TikTok
│       └── health/route.ts           # GET status das conexões
├── components/
│   ├── boot/      BootScreen, MatrixRain
│   ├── layout/    Sidebar, StatusBar
│   ├── chat/      ChatPanel, MessageList, MessageBubble, ChatInput, VoiceWaveform
│   ├── graph/     NoteGraph, GraphFilters
│   ├── editor/    MarkdownEditor, MarkdownPreview
│   ├── dashboard/ ExecutionPanel, ProjectCard, TaskChecklist, BlockersAlert
│   ├── metrics/   PostCard
│   └── ui/        HudCard, NeonButton, GlitchText, TypewriterText,
│                  PingIndicator, NeonChart
├── hooks/         useChat, useVault, useGraph, useVoiceInput, useVoiceOutput
├── store/         index.ts (Zustand)
├── lib/           vault.ts, graph.ts, painel.ts, claude.ts, social.ts
├── docs/
│   ├── DOCUMENTACAO.md               # este arquivo
│   └── superpowers/plans/2026-06-10-jarvis-second-brain.md  # plano de implementação
├── .env.local                        # chaves (gitignored)
├── .env.example                      # template versionado
└── README.md                         # guia rápido
```

Diferenças em relação ao spec original (consolidações deliberadas — ver §19):
- `styles/hud.css` foi consolidado em `app/globals.css` (Tailwind v4 usa um único entry CSS).
- `GraphFilters` inclui a legenda; `NodeTooltip` virou o `nodeLabel` HTML nativo do force-graph + painel lateral na página.
- `ProjectTabs`/`ProjectMetrics` e `EngagementChart`/`PlatformFilter` foram implementados inline nas páginas por serem usados em um único lugar.

---

## 5. Backend — Camada de Dados do Vault

### `lib/vault.ts` — núcleo de acesso ao vault

Todo acesso a disco passa por este módulo (marcado com `import "server-only"` para impedir bundle no cliente).

#### Cache em memória + watcher

```
loadVault() ──► cache existe? ──sim──► retorna
                    │não
                    ▼
        walk recursivo do VAULT_PATH
        (ignora .obsidian, .git, .trash, node_modules)
                    ▼
        para cada .md: fs.readFile + fs.stat + gray-matter
                    ▼
        ordena por modified desc; monta índices:
        byPath (path → arquivo) e byBasename (título minúsculo → arquivo)
                    ▼
        salva em globalThis.__vaultCache
```

- O cache vive em `globalThis` para sobreviver ao hot-reload do dev server do Next.js (módulos podem ser reavaliados, mas `globalThis` persiste).
- Um watcher `chokidar` singleton observa o vault inteiro (`depth: 12`, `ignoreInitial: true`). **Qualquer** evento (add/change/unlink) chama `invalidate()`, que zera o cache e incrementa `__vaultVersion`. A próxima requisição recarrega tudo.
- Arquivos ilegíveis (encoding inválido, permissão) são silenciosamente pulados para que um arquivo corrompido não derrube o vault inteiro.

#### Funções exportadas

| Função | Assinatura | Comportamento |
|---|---|---|
| `vaultOk()` | `→ boolean` | `fs.access(VAULT_PATH)` — usado pelo health check |
| `listFiles()` | `→ Omit<VaultFile,"content">[]` | Lista com metadados, sem o conteúdo (payload menor) |
| `resolveNote(slug)` | `→ VaultFile \| null` | Resolve por path exato, path+`.md`, ou basename (case-insensitive) — espelha a resolução de wikilinks do Obsidian |
| `readNote(slug)` | `→ NoteDetail \| null` | Conteúdo completo + frontmatter + wikilinks extraídos + **backlinks** (varre todos os arquivos procurando links para o título da nota) |
| `readRaw(slug)` | `→ string \| null` | Bytes exatos do arquivo em disco, com frontmatter — usado quando índices de linha precisam ser estáveis (painel) |
| `writeNote(slug, content)` | `→ string (path salvo)` | Cria diretórios se necessário, grava, invalida cache |
| `safeAbsPath(slug)` | `→ string` | Resolve o path absoluto e **lança erro se sair do vault** (proteção path traversal) |
| `searchVault(q, limit=50)` | `→ SearchResult[]` | Full-text multi-termo (ver abaixo) |
| `allTags()` | `→ string[]` | Tags únicas de todos os frontmatters, ordenadas |
| `rawFiles()` | `→ VaultFile[]` | Acesso interno completo (usado por `lib/graph.ts`) |

#### Algoritmo de busca (`searchVault`)

1. Query quebrada em termos minúsculos (termos com ≤ 2 chars descartados).
2. Para cada arquivo, o haystack é `título + conteúdo` em minúsculas.
3. **Todos os termos** precisam aparecer (AND); cada ocorrência soma 1 ao score.
4. Match no **título** soma +10 (boost).
5. Excerpt: 220 caracteres ao redor da primeira ocorrência, com quebras de linha colapsadas.
6. Resultado ordenado por score, limitado a 50.

#### Extração de wikilinks

Regex única usada em todo o projeto:

```
/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g
```

Cobre os três formatos do Obsidian: `[[Nota]]`, `[[Nota#Heading]]` e `[[Nota|alias]]` — captura apenas o alvo, descartando heading e alias.

### `lib/graph.ts` — construção do grafo

- **Nós:** um por arquivo `.md`, com `{id (path), title, type, folder, tags, linkCount}`.
- **Arestas:** para cada wikilink de cada arquivo, o alvo é resolvido primeiro como path completo (`03 Projects/X/Nota`), depois como basename. Self-links e duplicatas são descartados. `linkCount` conta entradas + saídas (usado para o tamanho do nó).
- **Tipo do nó** (`nodeType`) decide a cor, em ordem de prioridade:
  1. Frontmatter `type`: `moc|map|painel|index` → moc; `decision|decisao` → decision; `project|projeto` → project; `journal|daily|session` → journal
  2. Path contém `Maps` → moc; contém `Inbox` → inbox
  3. Pasta raiz começa com `01` → journal; `03` → project
  4. Título contém "decis" → decision
  5. Caso contrário → note

Resultado medido no vault real: **263 nós, 1.639 arestas**.

### `lib/painel.ts` — parser do Painel de Execução

Parseia o arquivo real `00 Notes/Maps/(C) Painel de Execucao.md` em estrutura tipada:

| Seção do .md | Como é parseado | Resultado |
|---|---|---|
| `**Semana:** ...` | Regex na linha | `semana: string` |
| `**Foco da semana:** ...` | Regex na linha | `foco: string` |
| `## Placar` (tabela md) | `parseTableRows` — split por `\|`, descarta header e separador | `placar: {frente, indicador, atual, alvo}[]` |
| `### Resultado obrigatorio` / `### Acoes` | Regex `- [ ]` / `- [x]` com **índice da linha** preservado | `tarefas: {text, done, line, section}[]` |
| `## Bloqueios` (tabela md) | `parseTableRows` | `bloqueios: {bloqueio, frente, proximaAcao}[]` |

- `stripWikilinks()` converte `[[X|alias]]` → `alias` e `[[path/X]]` → `X` para exibição limpa.
- **Decisão crítica de consistência:** o parse opera sobre `readRaw()` (arquivo exato em disco, **com** frontmatter), e o toggle de checkbox (`toggleCheckbox(raw, lineIdx)`) opera sobre a mesma string. Assim o índice de linha enviado pelo frontend sempre aponta para a linha certa — sem risco de desalinhamento entre parse e escrita. O arquivo é regravado byte a byte idêntico, exceto pelo `[ ]`↔`[x]` alterado (o frontmatter nunca é re-serializado, preservando formatação original).

### `lib/social.ts` — clientes de APIs sociais

- **Instagram (Graph API v21.0):** busca `followers_count` do perfil + 25 mídias com `like_count`/`comments_count`, e para cada mídia tenta `/insights?metric=impressions,reach,shares,saved` (falha silenciosa por mídia — alguns tipos não têm insights).
- **TikTok (Open API v2):** `POST /v2/video/list/` com até 20 vídeos; `view_count` é usado como impressões e alcance.
- Ambos normalizam para a mesma interface `SocialPost` e calculam `engagementRate = interações / alcance × 100` (1 casa decimal).
- Retornos possíveis: `{configured: false}` (sem token), `{configured: true, error}` (token presente mas API falhou), ou dados completos.

---

## 6. Backend — Route Handlers (API)

Todos em `app/api/`, executando no runtime Node.js do Next.js.

| Rota | Método | Request | Response | Erros |
|---|---|---|---|---|
| `/api/vault` | GET | — | `{files: [{path, title, frontmatter, modified, size}]}` | 500 se vault ilegível |
| `/api/vault/[...slug]` | GET | slug = path URL-encoded | `{path, title, content, frontmatter, wikilinks, backlinks, modified}` | 404 nota inexistente |
| `/api/vault/[...slug]` | PUT | `{content: string}` | `{ok: true, path}` | 400 body inválido ou path fora do vault |
| `/api/graph` | GET | — | `{nodes: GraphNode[], links: {source, target}[]}` | 500 |
| `/api/search` | GET | `?q=termo` | `{results: [{path, title, excerpt, score}]}` | — (query vazia → `[]`) |
| `/api/search` | GET | `?tags=1` | `{tags: string[]}` | — |
| `/api/painel` | GET | — | `Painel` (semana, foco, placar, tarefas, bloqueios, raw) | 404 painel não encontrado |
| `/api/painel` | POST | `{line: number}` | `{ok: true}` | 400 linha sem checkbox; 404 |
| `/api/projects` | GET | — | `{projects: [{name, dir, claudeMd, recentNotes, noteCount}]}` | — |
| `/api/chat` | POST | `{message, history?}` | **SSE** `text/event-stream` (ver §7) | 400 body; 500 sem API key |
| `/api/tts` | POST | `{text}` | `audio/mpeg` (stream) | 503 não configurado; 502 erro ElevenLabs |
| `/api/social/instagram` | GET | — | `{configured, followers, posts, error?}` | nunca lança — erro vai no body |
| `/api/social/tiktok` | GET | — | idem | idem |
| `/api/health` | GET | — | `{vault, claude, instagram, tiktok, elevenlabs}` (booleans) | — |

Notas de implementação:
- Os segmentos do `[...slug]` são `decodeURIComponent`-ados individualmente e re-unidos com `/` — necessário porque os paths do vault contêm espaços, parênteses e acentos (ex.: `00 Notes/Maps/(C) Painel de Execucao.md`).
- No Next.js 16, `params` é uma `Promise` — os handlers fazem `await ctx.params`.
- `/api/chat` define `export const maxDuration = 120` para respostas longas da IA.

---

## 7. Integração com IA (Claude)

### `lib/claude.ts`

**Dois modos de autenticação**, detectados automaticamente por `chatMode()`:

| Modo | Quando é usado | Como funciona |
|---|---|---|
| **`subscription`** (padrão) | `ANTHROPIC_API_KEY` vazio + login do Claude Code presente (`~/.claude/.credentials.json`) | Claude Agent SDK (`@anthropic-ai/claude-agent-sdk`) — usa a **assinatura Pro/Max** do Claude Code, sem custo por token. `query()` com `systemPrompt`, `maxTurns: 1`, `allowedTools: []` e `includePartialMessages: true` para receber os deltas de texto em streaming. Histórico vai inline no prompt (até 20 turnos). |
| **`api`** | `ANTHROPIC_API_KEY` preenchido no `.env.local` | SDK direto (`@anthropic-ai/sdk`), modelo `claude-opus-4-8`, `max_tokens: 4096`, `client.messages.stream()` — pago por token. |

Ambos os modos produzem o mesmo `AsyncGenerator<string>` de chunks de texto, consumido pela rota SSE. Detalhe importante: um `ANTHROPIC_API_KEY=""` vazio no `.env.local` seria herdado pelo processo do Claude Code e quebraria a autenticação por assinatura — o módulo **remove a variável vazia** do `process.env` na carga.

**System prompt** (conforme spec):

```
Você é JARVIS, o assistente pessoal de Leonardo de Saboia.
Você tem acesso ao segundo cérebro dele — um vault Obsidian com notas estratégicas, projetos e decisões.
Seja direto, objetivo e crítico quando necessário. Evite paredes de texto.
Responda sempre em português brasileiro.

Contexto atual do vault:
[contexto montado dinamicamente]
```

### Montagem do contexto (`buildVaultContext`)

1. **Notas fixas** (sempre presentes, nessa ordem):
   - `CLAUDE.md` (raiz do vault)
   - `00 Notes/Maps/(C) Painel de Execucao.md`
   - `00 Notes/Maps/(C) Registro de Decisoes.md`
   - fallback histórico para `04 Reviews` e `03 Projects/Conteudo Pessoal` quando existir no vault
2. **Notas dinâmicas:** keywords extraídas da mensagem (minúsculas, sem acentos via `normalize("NFD")`, sem stopwords pt-BR, máx. 8 termos) → `searchVault()` → top 5 resultados que ainda não estão no contexto.
3. Cada nota é truncada em **6.000 caracteres** e formatada como `### path\nconteúdo`, separadas por `---`.
4. Histórico de conversa: últimas **20 mensagens** são reenviadas (API é stateless).

### Streaming SSE (`app/api/chat/route.ts`)

```
Anthropic stream ──► for await (event)
                       └─ content_block_delta + text_delta
                            └─ controller.enqueue(`data: {"text":"..."}\n\n`)
                     ao final: data: {"done":true}
                     em erro:  data: {"error":"..."}
```

Headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`. Implementado com `ReadableStream` nativo — sem socket.io, conforme spec.

### Consumo no cliente (`hooks/useChat.ts`)

- `fetch` com `AbortController`; lê `res.body.getReader()` manualmente.
- Buffer de texto particionado por `\n\n`; cada linha `data: ` é parseada e o texto acumulado é gravado **na última mensagem do histórico** (que foi pré-inserida vazia como placeholder do assistente) — isso produz o efeito typewriter natural, dirigido pelo ritmo real do streaming.
- Em erro: placeholder vazio é removido, mensagem de erro exibida na UI.
- Callback `onAssistantDone(texto)` dispara o TTS quando a resposta completa.

---

## 8. Frontend — Sistema Visual

Tudo definido em `app/globals.css` usando o sistema `@theme` do Tailwind v4 (gera utilities como `text-neon`, `bg-bg`, `text-alert` a partir das variáveis).

### Paleta (conforme spec)

| Token | Valor | Uso |
|---|---|---|
| `--color-bg` | `#0a0a0a` | Fundo principal |
| `--color-neon` | `#00ff41` | Cor primária, texto principal |
| `--color-neon-dim` | `#008f11` | Secundária |
| `--color-text-dim` | `#4a9e5c` | Texto secundário |
| `--neon-border` | `rgba(0,255,65,0.2)` | Bordas e divisores |
| `--color-alert` | `#ff0000` | Bloqueios e erros |
| `--color-warn` | `#ffcc00` | Avisos |
| `--color-node-project` | `#00bfff` | Nós de projeto no grafo |
| `--color-node-journal` | `#cc00ff` | Nós de journal no grafo |

### Efeitos implementados

| Efeito | Técnica | Onde |
|---|---|---|
| **Scanlines** | `body.scanlines::after` — `repeating-linear-gradient` horizontal, opacidade ~3,5%, `pointer-events: none`, animação de drift de 12s | Tela inteira, sempre |
| **Vinheta CRT** | `::before` com `radial-gradient` escurecendo as bordas | Tela inteira |
| **Glitch** | Classe `.glitch` — pseudo-elementos `::before`/`::after` duplicam o texto via `attr(data-text)` em ciano/vermelho, keyframes com `clip-path: inset()` deslocado em momentos aleatórios do ciclo | Títulos (componente `GlitchText`) |
| **Matrix rain** | Canvas 2D — colunas de caracteres katakana/latinos caindo; fade por overdraw de `rgba(0,0,0,0.07)`; cabeça da coluna mais clara | Boot screen |
| **Bordas HUD** | Classe `.hud-clip` — `clip-path: polygon(...)` cortando os cantos superior-esquerdo e inferior-direito em 12px | Todos os cards, botões e inputs |
| **Cursor customizado** | SVG inline em data-URI no `cursor:` — ponto verde com anel; variante maior para elementos interativos | Global |
| **Glow** | `.text-glow` (text-shadow 2 camadas) e `.box-glow` (box-shadow externo + inset) | Hover/focus/elementos ativos |
| **Cursor de terminal** | `.term-cursor::after` com `█` piscando (`steps(1)`) | Typewriter e mensagens em streaming |
| **Flash de save** | `.save-flash` — keyframe de box-shadow verde intenso por 0,7s | Editor ao salvar |
| **Transição de página** | `AnimatePresence mode="wait"` + slide/fade + linha de scan vertical atravessando a tela | Troca de rota no layout `(jarvis)` |
| **Scrollbar/seleção** | Scrollbar fina verde; `::selection` verde com texto preto | Global |
| **Preview Markdown** | Classe `.md-preview` — estilos completos para h1-h3, tabelas, blockquote, código, checkboxes, listas com marcador `▸` | Editor |

---

## 9. Frontend — Páginas

### 9.1 `/` — Boot Screen

- Controlada por `booted` no Zustand (persistido em `sessionStorage` → aparece **uma vez por sessão** do navegador; fechar a aba e reabrir mostra de novo).
- Sequência: matrix rain de fundo → título "J.A.R.V.I.S" com glitch → linha typewriter `> initializing second brain interface v1.0 ...` → checklist revelada item a item (450ms entre itens) com dados **reais** de `/api/health`:
  - `[✓]` verde = conectado; `[—]` amarelo = opcional não configurado; `[✗]` vermelho = obrigatório falhou.
  - Itens: CORE SYSTEMS, VAULT CONNECTED, AI ONLINE, SOCIAL APIS, VOICE SYNTHESIS.
- Saída: animação de colapso vertical (estilo CRT desligando) → `router.push("/dashboard")`.
- Guarda de hidratação: renderiza tela preta até o estado do `sessionStorage` hidratar, evitando flash do boot para quem já bootou.

### 9.2 `/dashboard` — Painel de Execução

- **Saudação dinâmica** por hora do dia ("Bom dia/Boa tarde/Boa noite, Leonardo.") + data por extenso em pt-BR.
- **Card de foco da semana:** borda neon sólida + glow forte, mostra `semana` e `foco` parseados.
- **Placar:** tabela animada (stagger por linha); quando `atual` e `alvo` são numéricos, renderiza barra de progresso animada (width 0 → pct).
- **Tarefas de hoje:** checkboxes interativos com tick SVG animado (`pathLength`) e linha riscada animada. Clique → POST `/api/painel {line}` com **update otimista** (reverte se a API falhar) → recarrega o painel.
- **Bloqueios:** card vermelho (`accent="alert"`) com contador, borda lateral vermelha por item, próxima ação em amarelo.
- **Cards de projetos:** AllSet, Eleva, Conteúdo Pessoal, Plataforma 3D (atalhos para `/projects`).
- **Últimas notas modificadas:** 6 mais recentes (o `listFiles` já vem ordenado por `mtime`), linkando para o editor.
- **Clock digital** com segundos na StatusBar (renderizado client-only para evitar mismatch de hidratação).

### 9.3 `/chat` — JARVIS

- Layout full-height: header (título + waveform + toggle de voz), lista de mensagens, input fixo no rodapé.
- Prefixos de terminal: `[YOU] >` (verde claro) e `[JARVIS] >` (verde neon com glow).
- Resposta em streaming com cursor `█` piscando enquanto chega texto; indicador `PROCESSING...` pulsante antes do primeiro token.
- Input: `Enter` envia, `Shift+Enter` quebra linha; botão de microfone com **anel pulsante** (Framer Motion, scale+fade em loop) quando ouvindo.
- **Comandos de navegação** interceptados ANTES de ir para a IA (regex tolerante a variações, sem acentos):
  - "abrir grafo" / "grafo" → `/graph`
  - "dashboard" → `/dashboard`
  - "novo post" → `/editor/novo?template=post`
  - "buscar X" → `/explorer?q=X`
- Histórico persiste na sessão (Zustand + sessionStorage).
- Erro claro na UI quando `ANTHROPIC_API_KEY` está ausente.

### 9.4 `/graph` — Grafo 3D

- `react-force-graph-3d` importado com `next/dynamic` + `ssr: false` (Three.js não roda no servidor).
- **Nós:** cor por tipo (moc `#00ff41`, project `#00bfff`, decision `#ffcc00`, inbox `#666`, journal `#cc00ff`, note `#008f11`); tamanho `1 + linkCount × 0.6`.
- **Arestas:** verde translúcido com **partículas direcionais** animadas fluindo.
- **Interações:**
  - Hover → tooltip HTML estilizado (título, pasta, nº de links)
  - Click → painel lateral animado (slide-in da direita) com preview do conteúdo da nota (até 4.000 chars) + botão "Abrir no editor"
  - Double-click (2 cliques em <350ms, detectado manualmente) → navega para o editor
  - Drag/zoom nativos do force-graph
- **Filtros flutuantes:** pasta raiz, tipo, tag — filtram nós e mantêm apenas arestas cujas duas pontas sobrevivem. Os dados são **clonados** antes de ir pro force-graph (a lib muta `source`/`target` em objetos).
- **Reset view:** botão que chama `zoomToFit(600ms)` via incremento de um `resetSignal`.
- Contador "263 nós · 1639 conexões" no header.

### 9.5 `/explorer` — Explorador

- **Árvore de diretórios** construída client-side a partir da lista plana (Map aninhado de pastas), colapsável por pasta, ordenável por modificação ou nome.
- **Busca full-text** com debounce de 250ms → `/api/search?q=`; resultados com título, score, excerpt e path; a URL é sincronizada (`/explorer?q=...`) para suportar o comando de voz "buscar X".
- **Busca por tag** com autocomplete: lista de tags vinda de `/api/search?tags=1`, dropdown com até 8 sugestões; ao selecionar uma tag exata, filtra os arquivos pelo frontmatter.
- Página envolta em `<Suspense>` (requisito do Next.js para `useSearchParams`).

### 9.6 `/editor/[...slug]` — Editor

- **Split 50/50:** CodeMirror 6 à esquerda, preview renderizado à direita (atualiza a cada tecla).
- **CodeMirror:** tema dark customizado verde (caret, seleção, linha ativa, tooltips de autocomplete), `yamlFrontmatter({content: markdown(...)})` para highlight de frontmatter + markdown, line wrapping, números de linha.
- **Autocomplete de wikilinks:** fonte customizada do `@codemirror/autocomplete` ativada pelo padrão `[[` — lista todos os títulos do vault, insere `Título]]`.
- **Salvar:** `Ctrl+S` interceptado dentro do editor (keydown handler com `preventDefault`) ou botão — `PUT /api/vault/[path]` → flash neon na borda + indicador de "sujo" (`●` amarelo no título) limpo.
- **Backlinks** listados no rodapé como `[[links]]` clicáveis.
- **`/editor/novo`** — formulário de criação: título, pasta de destino (default `00 Notes/Inbox`) e template:

| Template | Frontmatter | Estrutura |
|---|---|---|
| Nota simples | `date, type: nota, tags: [nota]` | `# Título` |
| Decisão | `type: decisao` | Contexto / Decisão / Consequências / Conexões (linka `[[(C) Registro de Decisoes]]`) |
| Reunião | `type: reuniao` | Participantes / Pauta / Notas / Próximas ações (checkbox) |
| Post | `type: post, tags: [conteudo, post]` | Plataforma / Status / Hook / Roteiro / CTA |

- **"Abrir no Obsidian":** deep link `obsidian://open?vault=Second-brain&file=<path sem .md>`.

### 9.7 `/projects` — Dashboard de Projetos

- **Abas** com indicador animado (`layoutId` compartilhado do Framer Motion): AllSet | Eleva | Conteúdo Pessoal | Plataforma 3D.
- Dados de `/api/projects`: o `CLAUDE.md` de cada pasta de `03 Projects/` (renderizado em `<pre>` com até 8.000 chars), 5 notas mais recentes do projeto (clicáveis) e contagem total de notas. O endpoint aceita aliases como `03 Projects/Conteudo Pessoal` e escolhe a pasta existente no vault.
- **Card de métricas por projeto** com as metas do spec (valores-alvo fixos, pois o vault ainda não tem dados históricos estruturados):
  - AllSet: status MVP "em testes", TCC
  - Eleva: leads 0/10, propostas 0/1, receita R$0 / R$3.800/mês — com barras de progresso animadas
  - Conteúdo Pessoal: posts 0/1, seguidores (aponta para a configuração da API do Instagram)
  - Plataforma 3D: lojas 0/20, makers 0/20

### 9.8 `/metrics` — Métricas Sociais

- Busca paralela de `/api/social/instagram` e `/api/social/tiktok`.
- **Estado vazio** (nenhum token): card amarelo com bloco de `.env` copiável e instruções passo a passo (app no developers.facebook.com, permissões `instagram_basic` + `instagram_manage_insights`).
- Com dados: filtros por plataforma (todas/instagram/tiktok) e período (7d/30d/90d), contador de seguidores IG, gráfico de linha neon de engajamento por post (Recharts), **ranking por taxa de engajamento** com cards de post (thumbnail, data, plataforma, 6 métricas: impressões, alcance, curtidas, comentários, compartilhamentos, % engajamento).
- Erros parciais (ex.: token expirado) aparecem como aviso amarelo sem esconder a outra plataforma.
- **Auto-refresh a cada 30 minutos** + botão manual com estado "sincronizando...".

---

## 10. Frontend — Componentes

### `components/ui/` — primitivos

| Componente | Props | Descrição |
|---|---|---|
| `HudCard` | `title?, accent?: neon\|alert\|warn, delay?, className?` | Card com clip-path HUD, header opcional com marcador quadrado, entrada fade+slide-up, glow no hover |
| `NeonButton` | `variant?: solid\|ghost\|alert` + props nativas | Botão clip-path com uppercase tracking, glow no hover, `active:scale-95` |
| `GlitchText` | `text` | Span com classe `.glitch` + `data-text` (necessário para os pseudo-elementos) |
| `TypewriterText` | `text, speed?, cursor?, onDone?` | Revela `text.slice(0, n)` via interval; cursor de terminal opcional |
| `PingIndicator` | `on, label?` | Bolinha com `animate-ping` quando on (verde) / estática vermelha quando off |
| `NeonChart` | `data, xKey, yKey, height?` | LineChart Recharts com grid/eixos/tooltip no tema e `drop-shadow` na linha |

### `components/boot/`

- `MatrixRain` — canvas full-screen; estado das colunas em array de "drops"; redesenho a cada 45ms; prop `fade` para transição de saída; listener de resize.
- `BootScreen` — orquestra fetch do health + revelação sequencial + navegação (detalhado em §9.1).

### `components/layout/`

- `Sidebar` — logo JARVIS com glitch, 6 itens de navegação com ícones unicode (`◈ ◉ ⬡ ▤ ▣ ∿`), indicador ativo animado com `layoutId` (desliza entre itens), toggle global VOICE OUTPUT no rodapé.
- `StatusBar` — 4 `PingIndicator` (VAULT/AI/SOCIAL/TTS) com refresh do health a cada 60s; indicadores transientes `● LISTENING` / `∿ SPEAKING`; relógio `pt-BR` com `tabular-nums`.

### `components/dashboard/`, `components/chat/`, `components/graph/`, `components/editor/`, `components/metrics/`

Detalhados nas seções das respectivas páginas (§9).

---

## 11. Hooks Customizados

| Hook | Responsabilidade | Detalhes |
|---|---|---|
| `useChat` | Ciclo completo do chat | Envia POST, lê stream SSE manualmente, escreve incrementalmente no histórico do Zustand, update otimista + rollback de erro, `AbortController` |
| `useVault` | Lista de arquivos | Fetch único de `/api/vault` com estados loading/error; exporta também `encodeSlug()` (encode por segmento de path) |
| `useGraph` | Dados do grafo | Fetch de `/api/graph`; exporta `NODE_COLORS` (mapa tipo→cor usado pelo grafo e pela legenda) |
| `useVoiceInput` | STT | Web Speech API com tipos próprios (a API não tem tipos no TS padrão); `lang: pt-BR`, `interimResults: true` (transcrição parcial em tempo real no input); atalho global `Ctrl+Space`; `onFinal` dispara o envio automático ao parar de falar |
| `useVoiceOutput` | TTS | Tenta `POST /api/tts` → toca o MP3 via `Audio` + object URL; **qualquer falha** (503, rede) cai para `speechSynthesis` nativo pt-BR; corta texto em 1.200 chars; sincroniza `speaking` no store (alimenta waveform e status bar) |

---

## 12. Estado Global (Zustand)

`store/index.ts` — store única com middleware `persist`:

| Campo | Tipo | Persistido? | Uso |
|---|---|---|---|
| `booted` | boolean | ✅ sessionStorage | Boot screen só na 1ª visita da sessão |
| `voiceEnabled` | boolean | ✅ | Toggle global de TTS (sidebar + header do chat) |
| `chatHistory` | `ChatMessage[]` | ✅ | Histórico sobrevive à navegação entre páginas |
| `speaking` | boolean | ❌ | JARVIS falando (waveform, status bar) |
| `listening` | boolean | ❌ | Microfone ativo (anel, status bar) |
| `health` | `Health \| null` | ❌ | Status das conexões compartilhado entre boot e status bar |

Escolha de `sessionStorage` (não `localStorage`): o boot reaparece em cada nova sessão do navegador — comportamento "ligar o sistema" desejado — e o histórico de chat não fica acumulando indefinidamente.

---

## 13. Funcionalidades de Voz

### Entrada (STT)
- 100% nativa (`webkitSpeechRecognition` / `SpeechRecognition`) — sem custo, sem API key.
- Ativação: botão de microfone no chat **ou** `Ctrl+Space` em qualquer ponto da página de chat.
- Transcrição parcial aparece no input em tempo real; ao finalizar (silêncio), o texto é enviado automaticamente — passando primeiro pelo roteador de comandos de navegação.
- Detecção de suporte: o botão de microfone só aparece se o navegador tiver a API (Chrome/Edge sim; Firefox não).

### Saída (TTS)
- Fluxo: resposta do Claude completa → `onAssistantDone` → `speak()`.
- **ElevenLabs** via proxy server-side (`/api/tts`) — a API key nunca chega ao navegador. Modelo `eleven_multilingual_v2` (suporta pt-BR), `stability 0.5 / similarity_boost 0.7`.
- **Fallback automático e silencioso** para `speechSynthesis` (voz do sistema, `rate 1.05`).
- Texto e áudio são independentes: o texto já apareceu via streaming antes do áudio começar (spec: "não espera o áudio terminar para mostrar o texto").
- Feedback visual: `VoiceWaveform` — 9 barras com animação de altura defasada (delay incremental de 80ms).

---

## 14. Segurança

| Vetor | Mitigação |
|---|---|
| **Path traversal** na escrita de notas | `safeAbsPath()` resolve o path absoluto e verifica `startsWith(VAULT_PATH + sep)` — testado: `PUT /api/vault/..%2F..%2Fetc%2Fevil` → `400 {"error":"Path fora do vault"}` |
| **XSS** no preview Markdown | `remark-html` com sanitização padrão (`hast-util-sanitize`) — HTML bruto nas notas é removido |
| **Vazamento de API keys** | Todas as chamadas externas (Anthropic, ElevenLabs, Instagram, TikTok) acontecem só em route handlers server-side; nenhuma chave em código de cliente |
| **Código server-only no bundle** | `import "server-only"` em `lib/vault.ts`, `lib/graph.ts`, `lib/painel.ts`, `lib/claude.ts`, `lib/social.ts` — build falha se algum componente cliente tentar importá-los |
| **Escopo** | Aplicação desenhada para `localhost` apenas; sem autenticação (conforme spec — uso pessoal local) |

---

## 15. Performance e Cache

- **Cache em memória do vault:** o walk + parse dos 263 arquivos acontece **uma vez**; todas as requisições subsequentes (lista, busca, grafo, backlinks) servem do cache. Invalidação total via chokidar a cada mudança em disco (estratégia simples e correta; granularidade por arquivo seria otimização prematura neste tamanho de vault).
- **Hot-reload do vault:** editar uma nota no Obsidian reflete na interface na próxima requisição — sem reiniciar o servidor.
- **Grafo:** requisito do spec era < 3s para centenas de arquivos — o `/api/graph` responde em milissegundos após o cache aquecido (computação O(arquivos × links) em memória).
- **Bundles pesados só no cliente e sob demanda:** `react-force-graph-3d`/Three.js e CodeMirror entram via `next/dynamic` com `ssr: false` — não pesam nas outras páginas nem no SSR.
- **Payload reduzido:** `/api/vault` não envia o conteúdo das notas, só metadados.
- **Debounce** de 250ms na busca do explorer.
- **Update otimista** nos checkboxes do dashboard (UI responde instantaneamente).
- **Histórico de chat limitado** a 20 mensagens por requisição; notas de contexto truncadas em 6.000 chars (controle de custo/latência da IA).

---

## 16. Graceful Degradation

| Integração ausente | Comportamento |
|---|---|
| Nenhuma autenticação Claude (sem API key E sem login do Claude Code) | `/api/chat` retorna 500 com instrução de rodar `claude` + `/login` ou definir a key; boot mostra `[✗] AI ONLINE` |
| `ELEVENLABS_API_KEY` | `/api/tts` retorna 503; `useVoiceOutput` cai silenciosamente para o TTS nativo do navegador — voz continua funcionando |
| `ELEVENLABS_VOICE_ID` | Usa a voz padrão "Rachel" (`21m00Tcm4TlvDq8ikWAM`) |
| Tokens sociais | `/api/social/*` retorna `{configured: false}`; `/metrics` mostra card de instruções com o bloco de `.env` pronto para copiar |
| Vault inacessível | Health reporta `vault: false`; boot mostra `[✗] VAULT CONNECTED`; APIs retornam 500 com mensagem |
| Navegador sem Web Speech API | Botão de microfone não é renderizado |
| Token social presente mas API falha | `{configured: true, error}` → aviso amarelo na página sem esconder a outra plataforma |

---

## 17. Configuração e Ambiente

`.env.local` (gitignored; `.env.example` versionado como template):

```env
# Vault
VAULT_PATH=/home/leonardodesaboia/Desktop/Second-brain
OBSIDIAN_VAULT_NAME=Second-brain

# Claude API (ativa o chat)
ANTHROPIC_API_KEY=

# ElevenLabs (opcional — TTS de alta qualidade)
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=

# Instagram Graph API (opcional)
INSTAGRAM_ACCESS_TOKEN=
INSTAGRAM_USER_ID=

# TikTok (opcional)
TIKTOK_ACCESS_TOKEN=
```

Comandos:

```bash
npm run dev     # desenvolvimento em localhost:3000
npm run build   # build de produção
npm start       # serve o build de produção
npx tsc --noEmit  # type-check isolado
```

> Reinicie o dev server após alterar o `.env.local` — variáveis de ambiente são lidas no boot do processo.

---

## 18. Verificação Realizada

Tudo testado contra o **vault real** durante a implementação:

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | ✅ zero erros |
| `npm run build` (produção) | ✅ 20 rotas compiladas |
| Smoke test HTTP de todas as 9 páginas + 8 APIs | ✅ 17 × HTTP 200 |
| `/api/vault` contra o vault real | ✅ 263 arquivos com frontmatter parseado |
| `/api/graph` | ✅ 263 nós, 1.639 arestas |
| `/api/painel` | ✅ semana, foco, 6 linhas de placar, 4 tarefas, 3 bloqueios parseados do arquivo real |
| Toggle de checkbox (POST `/api/painel`) | ✅ `- [ ]` → `- [x]` persistido no `.md` real e **revertido** em seguida (vault deixado intacto) |
| Roundtrip de escrita (PUT cria nota, arquivo aparece em disco) | ✅ (arquivo de teste removido após) |
| Path traversal (`..%2F..%2Fetc%2Fevil`) | ✅ bloqueado com 400 |
| Chat sem API key | ✅ erro claro, sem crash |
| TTS sem API key | ✅ 503 (fallback nativo no cliente) |
| Social sem tokens | ✅ `{configured: false}` + estado vazio na UI |
| Busca `?q=eleva` | ✅ resultados rankeados com excerpt |

Histórico de commits (9):

```
2627d3c docs: README com setup e visão geral das seções
ea21591 feat: dashboard de projetos + métricas sociais (Instagram/TikTok) com estados vazios
ba6e122 feat: chat JARVIS com Claude streaming SSE + voz (STT nativo, TTS ElevenLabs com fallback)
57a95ab feat: grafo 3D interativo com filtros, painel lateral e partículas
c10c1dd feat: explorer com busca/tags/árvore + editor CodeMirror com preview, wikilink autocomplete e templates
66275a0 feat: UI base (HUD, boot, sidebar, statusbar) + dashboard com Painel de Execucao interativo
b50a681 feat: backend do vault — leitura, escrita, busca, grafo e health
6c5fb70 feat: setup Next.js + tema neon matrix + JetBrains Mono
f1b4308 Initial commit from Create Next App
```

---

## 19. Decisões de Implementação

Decisões tomadas onde o spec deixava margem, com justificativa:

1. **Next.js 16 (em vez de "14+")** — versão atual do `create-next-app`; o spec pedia "14+", e a 16 mantém o App Router com `params` assíncrono (ajuste feito nos handlers).
2. **Tailwind v4 com `@theme`** — substitui o `tailwind.config.ts` do spec; as cores viram CSS variables que geram utilities automaticamente. `styles/hud.css` foi consolidado no `globals.css` pelo mesmo motivo (entry único).
3. **Modelo `claude-opus-4-8`** — modelo Opus mais capaz disponível; o spec não fixava modelo.
4. **`readRaw()` para o painel** — o `readNote()` re-serializa o frontmatter via `matter.stringify`, o que poderia alterar formatação (ex.: datas) e desalinhar índices de linha. O parser e o toggle do painel operam sobre os bytes exatos do disco para que a escrita seja minimamente invasiva.
5. **Invalidação total de cache (não incremental)** — com ~260 arquivos o reload completo é barato (<100ms); a complexidade de invalidação por arquivo não se paga.
6. **Comandos de voz no cliente** — o roteamento ("abrir grafo" etc.) acontece antes da chamada à IA: navegação instantânea e sem custo de tokens para comandos triviais.
7. **Double-click manual no grafo** — `react-force-graph-3d` não expõe `onNodeDblClick`; implementado com janela de 350ms entre cliques no mesmo nó.
8. **Clonagem dos dados do grafo ao filtrar** — a lib muta `link.source`/`link.target` (transforma strings em referências de objeto); sem clone, re-filtrar quebraria.
9. **Métricas de projeto com metas fixas** — os valores-alvo (R$3.800/mês, 20 lojas/20 makers etc.) vêm do spec; os valores atuais espelham o Placar do painel. Quando houver dados estruturados no vault ou nas APIs sociais, esses cards são o ponto de integração.
10. **`sessionStorage` para o boot** — boot por sessão de navegador (não por aba ou para sempre), reproduzindo a sensação de "ligar o sistema".
11. **Sanitização do preview ligada** — mesmo sendo app local com conteúdo próprio, o `remark-html` roda com sanitização padrão; custo zero e elimina a classe de bug.
12. **`server-only` em todas as libs de backend** — garante em tempo de build que `fs`/chaves nunca vazem para o bundle do cliente.

---

## 20. Limitações Conhecidas e Próximos Passos

### Limitações atuais

- **Métricas de projetos** usam metas fixas do spec; ainda não há fonte de dados históricos para os gráficos de evolução temporal (o componente `NeonChart` já existe e é usado em `/metrics`).
- **Gráfico de crescimento de seguidores** depende de dados históricos que a Graph API não fornece retroativamente — exigiria persistir snapshots periódicos (ex.: um JSON ou nota no vault alimentado por cron).
- **STT** depende do navegador (Chrome/Edge têm Web Speech API; Firefox não).
- **Notificação push de mudanças no vault** — o cache invalida automaticamente, mas o frontend só vê a mudança na próxima requisição/navegação; um endpoint SSE de "vault mudou" (o `vaultVersion()` já existe em `lib/vault.ts` para isso) permitiria refresh ao vivo.
- **Busca** é linear em memória (suficiente para centenas de notas; para milhares, considerar um índice como MiniSearch/FlexSearch).
- **Sem testes automatizados** — a verificação foi por type-check, build e smoke tests HTTP contra o vault real.

### Próximos passos sugeridos

1. Preencher `ANTHROPIC_API_KEY` no `.env.local` e validar o chat de ponta a ponta.
2. Endpoint `GET /api/vault/events` (SSE) usando `vaultVersion()` para live-reload do frontend quando o vault mudar.
3. Snapshots diários de seguidores/engajamento (gravados no próprio vault) para alimentar os gráficos de evolução.
4. Ler os valores "atuais" das métricas de projeto diretamente do Placar do painel (parser já existe) em vez dos cards fixos.
5. Testes de unidade para `lib/painel.ts` e `lib/graph.ts` (parsers são os candidatos de maior valor).
