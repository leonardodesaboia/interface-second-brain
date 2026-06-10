# JARVIS Second Brain Web Visualizer — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicação web local Next.js com estética matrix/hacker que serve de interface visual e inteligente (chat com Claude, grafo 3D, editor, dashboards) para o vault Obsidian em `/home/leonardodesaboia/Desktop/Second-brain`.

**Architecture:** Projeto Next.js único (App Router) em `localhost:3000`. Backend via Route Handlers em `app/api/*` lendo o vault diretamente do filesystem (`fs/promises` + `gray-matter`). Frontend React com Tailwind (tema neon), Framer Motion, Zustand, react-force-graph-3d, CodeMirror 6 e Recharts. Streaming de IA via SSE nativo (`ReadableStream`). Sem banco de dados — persistência direto nos `.md`.

**Tech Stack:** Next.js 15 (App Router, TS), Tailwind CSS v4, framer-motion, zustand, gray-matter, remark/unified, @anthropic-ai/sdk, react-force-graph-3d, @uiw/react-codemirror (@codemirror/lang-markdown), recharts, chokidar.

**Spec:** `(C) Prompt - JARVIS Second Brain Web Visualizer.md` (raiz do repositório) — é a fonte de verdade para visual, rotas e comportamento.

---

### Task 1: Setup do projeto

**Files:** scaffold completo (`package.json`, `app/`, `tailwind` via CSS v4, `tsconfig.json`), `.env.local`, `.env.example`, `styles/globals.css` (importado em `app/layout.tsx`), `lib/theme.ts` (constantes de cor).

- [ ] Mover temporariamente o `(C) Prompt*.md` para fora, rodar `npx create-next-app@latest . --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*" --use-npm`, devolver o arquivo
- [ ] `git init` + commit inicial
- [ ] Instalar deps: `npm i framer-motion zustand gray-matter remark remark-html unified @anthropic-ai/sdk react-force-graph-3d three @uiw/react-codemirror @codemirror/lang-markdown @codemirror/autocomplete recharts chokidar`
- [ ] `.env.local`: `VAULT_PATH=/home/leonardodesaboia/Desktop/Second-brain` + chaves vazias documentadas; `.env.example` versionado
- [ ] `app/layout.tsx`: JetBrains Mono via `next/font/google`, fundo `#0a0a0a`, cores neon como CSS variables (`--neon`, `--neon-dim`, `--neon-border`, `--alert`, `--warn`) no `globals.css` com `@theme` do Tailwind v4
- [ ] `globals.css`: scanlines overlay (fixed, repeating-linear-gradient, opacity 4%, pointer-events none), cursor customizado (ponto verde via `cursor: url(data:svg...)`), scrollbar verde, seleção verde
- [ ] Verificar: `npm run dev` responde 200 em `/`; commit

### Task 2: Backend do vault

**Files:** `lib/vault.ts`, `lib/graph.ts`, `app/api/vault/route.ts`, `app/api/vault/[...slug]/route.ts`, `app/api/search/route.ts`, `app/api/graph/route.ts`, `app/api/health/route.ts`, `lib/vault.test.ts` (node:test) ou verificação via curl.

- [ ] `lib/vault.ts`: `listFiles()` (walk recursivo ignorando `.obsidian`, retorna `{path,title,frontmatter,modified,size}`), `readNote(slug)` (conteúdo + frontmatter + wikilinks + backlinks), `writeNote(slug, content)` (valida path dentro do VAULT_PATH — proteção path traversal), `searchVault(q)` (full-text com excerpt e score por nº de matches), cache em memória com TTL invalidado por chokidar (módulo singleton)
- [ ] `lib/graph.ts`: regex `/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g`, resolve targets por título/basename, nodes com `{id,title,type,folder,tags,linkCount}`, type derivado de frontmatter `type` ou pasta (Maps→moc, 03 Projects→project, Inbox→inbox, 01 Journals→journal, decisão→decision)
- [ ] Route handlers conforme contratos do spec (§ Route Handlers da API)
- [ ] `app/api/health/route.ts`: vault (fs.access), claude (`!!process.env.ANTHROPIC_API_KEY`), instagram/tiktok/elevenlabs (tokens presentes)
- [ ] Verificar com curl cada rota contra o vault real (263 arquivos); commit

### Task 3: UI base — componentes HUD, boot, layout

**Files:** `components/ui/{HudCard,NeonButton,GlitchText,TypewriterText,PingIndicator}.tsx`, `components/boot/{BootScreen,MatrixRain}.tsx`, `components/layout/{Sidebar,StatusBar}.tsx`, `app/(jarvis)/layout.tsx`, `app/page.tsx`, `store/index.ts`, `styles/hud.css`.

- [ ] Zustand store: `{ booted, setBooted, voiceEnabled, health, chatHistory }` (persist parcial em sessionStorage para `booted`)
- [ ] `HudCard`: clip-path polygon com cantos cortados, borda `rgba(0,255,65,.2)`, glow em hover
- [ ] `GlitchText`: keyframes CSS com clip-path deslocado + pseudo-elementos; `TypewriterText`: revela caracteres com interval
- [ ] `MatrixRain`: canvas full-screen, colunas de caracteres katakana/latin caindo
- [ ] `BootScreen`: matrix rain ~2.5s + checklist `[✓] VAULT CONNECTED` etc. (dados reais de `/api/health`) com staggerChildren + glitch de saída → router.push(/dashboard)
- [ ] `app/page.tsx`: mostra BootScreen se `!booted`, senão redirect `/dashboard`
- [ ] `(jarvis)/layout.tsx`: Sidebar fixa (links: DASHBOARD, CHAT, GRAPH, EXPLORER, PROJECTS, METRICS com indicador ativo) + StatusBar inferior (health pings, clock)
- [ ] Verificar visualmente via dev server; commit

### Task 4: Dashboard

**Files:** `app/(jarvis)/dashboard/page.tsx`, `components/dashboard/{ExecutionPanel,ProjectCard,TaskChecklist,BlockersAlert}.tsx`, `lib/painel.ts` (parser), `app/api/painel/route.ts` (GET parseado + POST toggle de checkbox).

- [ ] `lib/painel.ts`: parser do `(C) Painel de Execucao.md` real — seções `## Semana atual` (semana, foco), `## Placar` (tabela md), `### Acoes`/`### Resultado obrigatorio` (checkboxes `- [ ]`), `## Bloqueios` (tabela)
- [ ] Toggle de checkbox: POST com índice da linha → reescreve `- [ ]`↔`- [x]` no arquivo via `writeNote`
- [ ] Página: saudação dinâmica + clock animado, card de foco (borda neon brilhante), placar com barras de progresso, checklist interativa com tick animado, bloqueios em `#ff0000`, cards de projetos, últimas 5 notas modificadas
- [ ] Verificar parse contra arquivo real e toggle persistindo; commit

### Task 5: Explorer + Editor

**Files:** `app/(jarvis)/explorer/page.tsx`, `app/(jarvis)/editor/[...slug]/page.tsx`, `components/editor/{MarkdownEditor,MarkdownPreview}.tsx`, `hooks/useVault.ts`.

- [ ] Explorer: árvore colapsável da estrutura do vault (a partir de `/api/vault`), busca full-text com debounce (`/api/search?q=`), filtro por tag com autocomplete, ordenação (modified/nome), suporte a `?q=` na URL
- [ ] Editor: CodeMirror 6 (tema dark custom verde) + preview remark lado a lado 50/50, Ctrl+S → PUT + flash neon, autocomplete de `[[` com lista de notas, botão "Nova nota" com templates (nota/decisão/reunião/post → frontmatter automático), deep link `obsidian://open?vault=Second-brain&file=...`
- [ ] Verificar abrir/editar/salvar nota real; commit

### Task 6: Grafo 3D

**Files:** `app/(jarvis)/graph/page.tsx`, `components/graph/{NoteGraph,GraphFilters,NodeTooltip}.tsx`, `hooks/useGraph.ts`.

- [ ] `NoteGraph`: `react-force-graph-3d` com `next/dynamic` (`ssr:false`), cores por type (moc `#00ff41`, project `#00bfff`, decision `#ffcc00`, inbox `#666`, journal `#cc00ff`), `nodeVal` por linkCount, `linkDirectionalParticles`
- [ ] Interações: hover tooltip, click → painel lateral com conteúdo da nota, double-click → `/editor/[slug]`, botão reset view (`zoomToFit`)
- [ ] `GraphFilters`: painel flutuante com filtro por pasta/tag/type
- [ ] Verificar com dados reais (<3s); commit

### Task 7: Chat JARVIS + Claude SSE

**Files:** `app/api/chat/route.ts`, `lib/claude.ts`, `app/(jarvis)/chat/page.tsx`, `components/chat/{ChatPanel,MessageList,MessageBubble,ChatInput,VoiceWaveform}.tsx`, `hooks/useChat.ts`.

- [ ] `lib/claude.ts`: context builder — sempre `CLAUDE.md` + `(C) Painel de Execucao.md` + `(C) Registro de Decisoes.md`, + top-5 da busca por keywords da mensagem; system prompt do spec; modelo `claude-sonnet-4-6`
- [ ] `app/api/chat/route.ts`: POST `{message, history}` → `client.messages.stream()` → `ReadableStream` SSE (`data: {"text":...}\n\n`, evento `done`)
- [ ] `useChat`: fetch + ReadableStream reader, acumula chunks no estado (typewriter natural via streaming)
- [ ] UI: prefixos `[YOU] >` / `[JARVIS] >`, Enter envia / Shift+Enter quebra linha, indicador `PROCESSING...`, erro claro se `ANTHROPIC_API_KEY` ausente
- [ ] Comandos: "abrir grafo"→/graph, "dashboard"→/dashboard, "novo post"→/editor/novo?template=post, "buscar X"→/explorer?q=X (matching no client antes de enviar à IA quando vier de voz)
- [ ] Verificar streaming com curl e na UI; commit

### Task 8: Voz

**Files:** `hooks/useVoiceInput.ts`, `hooks/useVoiceOutput.ts`, `app/api/tts/route.ts`.

- [ ] `useVoiceInput`: `webkitSpeechRecognition`, `lang: pt-BR`, interim results no input em tempo real, atalho Ctrl+Space, anel pulsante no botão do mic
- [ ] `useVoiceOutput`: tenta `POST /api/tts` (ElevenLabs, retorna audio/mpeg) → `Audio`; fallback `speechSynthesis` pt-BR; toggle global no header; waveform animado enquanto fala; texto e áudio simultâneos
- [ ] Graceful: sem ELEVENLABS_API_KEY → fallback silencioso para TTS nativo
- [ ] Commit

### Task 9: Projects + Metrics + APIs sociais

**Files:** `app/(jarvis)/projects/page.tsx`, `components/projects/{ProjectTabs,ProjectMetrics}.tsx`, `app/(jarvis)/metrics/page.tsx`, `components/metrics/{PostCard,EngagementChart,PlatformFilter}.tsx`, `components/ui/NeonChart.tsx`, `lib/social.ts`, `app/api/social/{instagram,tiktok}/route.ts`, `app/api/projects/route.ts`.

- [ ] `/api/projects`: lê `03 Projects/*/CLAUDE.md` + 5 notas mais recentes por projeto
- [ ] Projects: abas AllSet | Eleva | Conteúdo Pessoal | Plataforma 3D, cards de métricas do spec (metas hardcoded onde indicado: R$3.800/mês Eleva, 20 lojas/20 makers), barras animadas
- [ ] `lib/social.ts`: Instagram Graph API (`/{user-id}/media` + insights) e TikTok (`/v2/video/list/`); sem token → `{configured:false}`
- [ ] Metrics: cards de post, ranking por engajamento, gráfico de seguidores (Recharts neon), filtros plataforma/período, auto-refresh 30min, estado vazio com instruções de configuração
- [ ] Commit

### Task 10: Polish + verificação final

- [ ] Transições de página com `AnimatePresence` (scan horizontal), counters animados (`useInView`), hover glow consistente
- [ ] `npm run build` sem erros; dev server: curl 200 em todas as páginas e rotas de API
- [ ] Commit final

---

**Self-review:** cobertura do spec verificada seção a seção (visual ✓, páginas 1-8 ✓, voz ✓, API ✓, contexto IA ✓, env ✓, NFRs: cache+chokidar na Task 2, graceful degradation nas Tasks 7-9, desktop-first 1280px+ no layout).
