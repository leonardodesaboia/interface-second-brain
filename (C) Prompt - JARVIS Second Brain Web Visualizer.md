# Prompt — JARVIS Second Brain Web Visualizer

> Prompt detalhado para construção da aplicação web do segundo cérebro com interface estilo JARVIS/Matrix.

---

## Visão Geral

Construa uma aplicação web local com estética **matrix/hacker** (fundo preto, verde neon `#00ff41`, tipografia monospace) que funciona como interface visual e inteligente para um vault Obsidian. A aplicação deve ter personalidade JARVIS — respostas por voz, animações reativas, sensação de sistema vivo e responsivo.

A aplicação é um **projeto Next.js** rodando em `localhost:3000`. O backend (leitura do vault, IA, APIs sociais) é implementado via **Route Handlers do App Router** (`app/api/...`) — sem servidor separado. Os arquivos do vault Obsidian são lidos diretamente do sistema de arquivos via path configurável em `.env`.

---

## Stack Técnica

### Framework
- **Next.js 14+** com App Router
- **TypeScript** em todo o projeto
- Rodar com `next dev` — backend e frontend no mesmo processo

### Backend (Route Handlers em `app/api/`)
- **Leitura do vault:** `fs/promises` direto no servidor Next.js; path configurável em `.env` como `VAULT_PATH`
- **Parser:** `gray-matter` para frontmatter YAML + `remark` / `unified` para Markdown
- **Grafo:** extração de wikilinks `[[note]]` de todos os `.md` para construir nós e arestas
- **Streaming de IA:** Route Handler com `Response` + `ReadableStream` para SSE (Server-Sent Events) — nativo do Next.js, sem socket.io
- **IA:** Anthropic Claude API via SDK oficial `@anthropic-ai/sdk` com streaming habilitado
- **Métricas sociais:** Instagram Graph API + TikTok API (tokens em `.env`)
- **Watcher de arquivos:** `chokidar` em um script separado ou via `next.config.js` custom server para hot-reload do vault

### Frontend (componentes React no App Router)
- **Estilos:** Tailwind CSS com tema customizado + variáveis CSS para o sistema de cores neon
- **Fonte:** `JetBrains Mono` via `next/font/google` — monospace em toda a interface
- **Animações:** Framer Motion para transições, micro-interações e efeitos de entrada/saída
- **Grafo de notas:** `react-force-graph-3d` para grafo 3D interativo; fallback para `react-force-graph-2d` se performance exigir
- **Editor Markdown:** CodeMirror 6 com syntax highlight de Markdown e preview em tempo real lado a lado
- **Gráficos/Métricas:** Recharts para dashboards de projetos e posts
- **Voz (entrada):** Web Speech API nativa (`SpeechRecognition`) — sem dependência externa
- **Voz (saída):** ElevenLabs API para voz sintética de alta qualidade; fallback para `SpeechSynthesis` nativo
- **Chat UI:** interface consumindo `/api/chat` com streaming via SSE, resposta visível caractere a caractere
- **Estado global:** Zustand para estado compartilhado (vault data, chat history, settings)

---

## Identidade Visual

```
Background principal:  #000000 ou #0a0a0a
Cor primária (neon):   #00ff41
Cor secundária:        #008f11
Texto principal:       #00ff41
Texto secundário:      #4a9e5c
Borders/dividers:      rgba(0, 255, 65, 0.2)
Accent de alerta:      #ff0000 (bloqueios e riscos)
Accent de atenção:     #ffcc00 (avisos)
Fonte global:          JetBrains Mono, monospace
```

### Elementos visuais obrigatórios

- **Scanlines:** overlay CSS sutil com linhas horizontais finas animadas sobre toda a tela, opacidade ~3-5%
- **Efeito glitch:** aplicado em títulos principais e na tela de boot — keyframes CSS com `clip-path` deslocado + Framer Motion para timing
- **Matrix rain:** tela de boot/loading com caracteres caindo em colunas via canvas; some após carregamento
- **Bordas HUD:** todos os cards e painéis com cantos cortados em ângulo via `clip-path: polygon(...)` — estilo cockpit futurista
- **Cursor customizado:** ponto verde pulsante substituindo o cursor padrão do sistema
- **Glow nos elementos interativos:** `text-shadow` e `box-shadow` verde neon em hover e focus
- **Transições de página:** Framer Motion com efeito de "scan" horizontal ao navegar entre seções
- **Indicadores de status:** ícones pulsantes (`animate-ping` do Tailwind) para conexão ativa, IA processando, voz ativa

---

## Estrutura de Pastas do Projeto

```
jarvis-second-brain/
├── app/
│   ├── layout.tsx                  # Layout global com fonte, tema, providers
│   ├── page.tsx                    # Redireciona para /dashboard
│   ├── (jarvis)/                   # Route group com layout compartilhado (sidebar)
│   │   ├── layout.tsx              # Sidebar + área principal
│   │   ├── dashboard/page.tsx      # Home / Painel de Execução
│   │   ├── chat/page.tsx           # Interface JARVIS
│   │   ├── graph/page.tsx          # Grafo 3D de notas
│   │   ├── explorer/page.tsx       # Explorador de notas
│   │   ├── editor/[...slug]/page.tsx # Editor de nota específica
│   │   ├── projects/page.tsx       # Dashboard de projetos
│   │   └── metrics/page.tsx        # Métricas de posts
│   └── api/
│       ├── vault/
│       │   ├── route.ts            # GET: listar arquivos do vault
│       │   └── [slug]/route.ts     # GET: ler nota | PUT: salvar nota
│       ├── graph/route.ts          # GET: nós e arestas do grafo
│       ├── search/route.ts         # GET: busca full-text no vault
│       ├── chat/route.ts           # POST: chat com Claude (streaming SSE)
│       ├── social/
│       │   ├── instagram/route.ts  # GET: métricas Instagram
│       │   └── tiktok/route.ts     # GET: métricas TikTok
│       └── health/route.ts         # GET: status das conexões (vault, IA, APIs)
├── components/
│   ├── boot/
│   │   ├── BootScreen.tsx          # Animação de inicialização
│   │   └── MatrixRain.tsx          # Canvas matrix rain
│   ├── layout/
│   │   ├── Sidebar.tsx             # Navegação lateral
│   │   └── StatusBar.tsx           # Barra inferior com status
│   ├── chat/
│   │   ├── ChatPanel.tsx           # Container do chat
│   │   ├── MessageList.tsx         # Histórico de mensagens
│   │   ├── MessageBubble.tsx       # Bolha de mensagem com typewriter
│   │   ├── ChatInput.tsx           # Input + botão de microfone
│   │   └── VoiceWaveform.tsx       # Animação de ondas sonoras
│   ├── graph/
│   │   ├── NoteGraph.tsx           # Wrapper do react-force-graph-3d
│   │   ├── GraphFilters.tsx        # Filtros de pasta/tag/projeto
│   │   └── NodeTooltip.tsx         # Tooltip ao hover nos nós
│   ├── editor/
│   │   ├── MarkdownEditor.tsx      # CodeMirror 6
│   │   └── MarkdownPreview.tsx     # Preview renderizado
│   ├── dashboard/
│   │   ├── ExecutionPanel.tsx      # Painel de Execução visual
│   │   ├── ProjectCard.tsx         # Card compacto de projeto
│   │   ├── TaskChecklist.tsx       # Checkboxes interativos
│   │   └── BlockersAlert.tsx       # Bloqueios em destaque vermelho
│   ├── projects/
│   │   ├── ProjectTabs.tsx         # Abas por projeto
│   │   └── ProjectMetrics.tsx      # Cards de métricas por projeto
│   ├── metrics/
│   │   ├── PostCard.tsx            # Card de post com métricas
│   │   ├── EngagementChart.tsx     # Gráfico Recharts neon
│   │   └── PlatformFilter.tsx      # Filtro Instagram/TikTok
│   └── ui/
│       ├── HudCard.tsx             # Card com bordas HUD (clip-path)
│       ├── NeonButton.tsx          # Botão com glow verde
│       ├── GlitchText.tsx          # Texto com efeito glitch
│       ├── TypewriterText.tsx      # Texto com efeito typewriter
│       ├── PingIndicator.tsx       # Indicador pulsante de status
│       └── NeonChart.tsx           # Wrapper Recharts com tema neon
├── hooks/
│   ├── useVoiceInput.ts            # Web Speech API (STT)
│   ├── useVoiceOutput.ts           # ElevenLabs / SpeechSynthesis (TTS)
│   ├── useChat.ts                  # Lógica de chat com streaming SSE
│   ├── useVault.ts                 # Fetch e cache de dados do vault
│   └── useGraph.ts                 # Fetch e estado do grafo
├── store/
│   └── index.ts                    # Zustand store global
├── lib/
│   ├── vault.ts                    # Funções de leitura/escrita do vault (server-side)
│   ├── graph.ts                    # Parser de wikilinks e construção do grafo
│   ├── claude.ts                   # Wrapper Anthropic SDK + context builder
│   └── social.ts                   # Clientes Instagram e TikTok
├── styles/
│   ├── globals.css                 # Scanlines, cursor customizado, reset
│   └── hud.css                     # Bordas HUD, glow, efeitos visuais
├── .env.local
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

---

## Estrutura de Páginas e Seções

A aplicação usa o layout do App Router — sidebar fixa à esquerda, área principal dinâmica à direita.

### 1. Tela de Boot (`/`)
- Aparece apenas no primeiro acesso da sessão (controlado por estado Zustand)
- Animação de inicialização estilo terminal: texto aparece linha a linha com efeito typewriter
- Matrix rain em canvas de fundo por ~2-3 segundos
- Checklist animada de conexões: `[✓] VAULT CONNECTED`, `[✓] AI ONLINE`, `[...] SOCIAL APIS`
- Transição com glitch para `/dashboard`

### 2. Home / Dashboard (`/dashboard`)
- Saudação dinâmica com nome do usuário e data atual
- **Painel de Execução visual** — leitura e parse do `(C) Painel de Execucao.md`:
  - Foco da semana em destaque (card principal com borda neon brilhante)
  - Placar de projetos (tabela animada com barras de progresso neon)
  - Tarefas do dia com checkboxes interativos — ao marcar, salva no `.md` via `PUT /api/vault/[slug]`
  - Bloqueios ativos destacados em vermelho (`#ff0000`)
- Status dos projetos em cards compactos (AllSet, Eleva, Conteúdo Pessoal, Plataforma 3D)
- Últimas notas modificadas (via `fs.stat` no Route Handler)
- Clock digital animado no canto superior direito

### 3. JARVIS Chat (`/chat`)
- Layout full-height com histórico de mensagens e input fixo no rodapé
- Visual de terminal: usuário com prefixo `[YOU] >` em verde claro, JARVIS com `[JARVIS] >` em verde neon brilhante
- Streaming via SSE: resposta de texto aparece caractere a caractere (typewriter em tempo real)
- Input com envio por `Enter`, suporte a `Shift+Enter` para nova linha
- Botão de microfone com animação de anel pulsante quando ativo
- Toggle de síntese de voz (ElevenLabs) com barra de ondas animada enquanto fala
- Indicador `PROCESSING...` pulsante enquanto aguarda resposta
- Contexto enviado para a IA em cada requisição:
  - Sempre: `CLAUDE.md` raiz + `Painel de Execucao.md` + `Registro de Decisoes.md`
  - Dinâmico: arquivos do vault que contêm as keywords da pergunta
- Comandos de voz mapeados para navegação:
  - "Abrir grafo" → `/graph`
  - "Dashboard" → `/dashboard`
  - "Novo post" → `/editor/novo` com template de post
  - "Buscar [termo]" → `/explorer?q=[termo]`

### 4. Grafo de Notas (`/graph`)
- `react-force-graph-3d` com dados de `GET /api/graph`
- Nós com tamanho proporcional ao número de backlinks
- Cores por categoria (lida do frontmatter `type` ou pela pasta):
  - MOCs/Maps: `#00ff41` (verde neon brilhante)
  - Projetos: `#00bfff` (azul neon)
  - Decisões: `#ffcc00` (amarelo)
  - Inbox: `#666666` (cinza)
  - Journals: `#cc00ff` (roxo)
- Interações: hover (tooltip), click (painel lateral com conteúdo), double-click (navega para editor), drag, zoom
- Partículas animadas fluindo nas arestas (opção nativa do `react-force-graph`)
- Painel de filtros flutuante: filtrar por pasta, tag ou projeto
- Botão "Reset view" para centralizar o grafo

### 5. Explorador de Notas (`/explorer`)
- Árvore de arquivos navegável espelhando a estrutura do vault
- Busca full-text em tempo real via `GET /api/search?q=...`
- Busca por tags com autocomplete (lista de tags extraídas de todos os frontmatters)
- Ordenação: por data de modificação, nome, ou relevância
- Click em nota → abre no editor

### 6. Editor de Notas (`/editor/[...slug]`)
- CodeMirror 6 à esquerda, preview Markdown renderizado à direita (split 50/50)
- Syntax highlight de Markdown + frontmatter YAML
- Autocomplete de wikilinks: ao digitar `[[`, lista notas existentes do vault
- `Ctrl+S` para salvar — chama `PUT /api/vault/[slug]` — confirmação com animação flash neon
- Botão "Nova nota" com seleção de template (nota simples, decisão, reunião, post)
- Frontmatter YAML gerado automaticamente ao criar nota (date, type, tags)
- Botão "Abrir no Obsidian" via deep link `obsidian://open?vault=...&file=...`

### 7. Dashboard de Projetos (`/projects`)
- Abas para cada projeto ativo: AllSet | Eleva | Conteúdo Pessoal | Plataforma 3D
- Cada aba lê o `CLAUDE.md` do projeto e arquivos da pasta do projeto
- Cards de métricas por projeto:
  - **AllSet:** status MVP (em testes), progresso TCC (seções/total), link para código externo
  - **Eleva:** leads mapeados, propostas enviadas, receita acumulada vs meta (R$3.800/mês), barra de progresso animada
  - **Conteúdo Pessoal:** posts publicados vs meta, seguidores atuais (via API Instagram), próximo conteúdo planejado
  - **Plataforma 3D:** lojas validadas/20, makers validados/20, status geral
- Gráficos de linha (Recharts) com estilo neon para evolução temporal (onde houver dados históricos)
- Últimas notas do projeto (5 mais recentes por data de modificação)

### 8. Métricas de Posts (`/metrics`)
- Conecta via `GET /api/social/instagram` e `GET /api/social/tiktok`
- Dados por post: impressões, alcance, curtidas, comentários, compartilhamentos, salvamentos, taxa de engajamento
- Cards de post com thumbnail, data, plataforma e métricas em destaque
- Gráfico de crescimento de seguidores ao longo do tempo
- Ranking de posts por engajamento
- Filtros por plataforma (Instagram / TikTok) e período (7d, 30d, 90d)
- Auto-refresh a cada 30 minutos + botão de refresh manual com animação de loading neon
- Estado vazio com instruções de configuração se tokens não estiverem no `.env`

---

## Funcionalidades de Voz

### Entrada — Speech-to-Text
- Web Speech API nativa (`window.SpeechRecognition`) — sem API externa
- Ativação: botão na interface de chat ou atalho `Ctrl+Space`
- Indicador visual: anel pulsante verde animado (Framer Motion) enquanto escuta
- Transcrição aparece em tempo real no campo de input
- `lang: 'pt-BR'` para português brasileiro
- Comandos de voz mapeados para ações de navegação (listados na seção do Chat)

### Saída — Text-to-Speech
- **ElevenLabs API** como opção principal: voz sintética com personalidade neutra/robótica
- **Fallback:** `window.speechSynthesis` nativo (voz do sistema)
- Toggle global no header para ativar/desativar
- Controle de velocidade e volume
- Feedback visual enquanto JARVIS fala: barra de ondas sonoras animada com Framer Motion
- Resposta de texto e áudio iniciam simultaneamente (não espera o áudio terminar para mostrar o texto)

---

## Route Handlers da API

```typescript
// GET /api/vault
// Retorna lista de todos os arquivos .md com metadados
{ files: Array<{ path, title, frontmatter, modified, size }> }

// GET /api/vault/[...slug]
// Retorna conteúdo completo de uma nota
{ path, title, content, frontmatter, backlinks, wikilinks }

// PUT /api/vault/[...slug]
// Salva conteúdo de uma nota no sistema de arquivos
body: { content: string }

// GET /api/graph
// Retorna nós e arestas para o grafo
{ nodes: Array<{ id, title, type, folder, tags, linkCount }>, links: Array<{ source, target }> }

// GET /api/search?q=termo
// Busca full-text nos arquivos do vault
{ results: Array<{ path, title, excerpt, score }> }

// POST /api/chat (streaming SSE)
// Envia mensagem para Claude com contexto do vault
body: { message: string, history: Message[] }
stream: text/event-stream com chunks da resposta

// GET /api/social/instagram
// Métricas de posts do Instagram via Graph API
{ posts: [...], followers: [...], summary: {...} }

// GET /api/social/tiktok
// Métricas de posts do TikTok
{ posts: [...], followers: [...], summary: {...} }

// GET /api/health
// Status de todas as conexões
{ vault: boolean, claude: boolean, instagram: boolean, tiktok: boolean, elevenlabs: boolean }
```

---

## Animações Detalhadas

| Elemento | Animação | Biblioteca |
|---|---|---|
| Boot screen | Matrix rain + typewriter + checklist | Canvas + Framer Motion |
| Títulos | Glitch com clip-path | Framer Motion + CSS keyframes |
| Cards | Fade in com slide-up escalonado | Framer Motion |
| Grafo | Partículas nas arestas, nós pulsando | react-force-graph-3d |
| Chat (JARVIS) | Typewriter caractere a caractere via SSE | React state |
| Microfone ativo | Anel pulsante animado | Framer Motion |
| JARVIS falando | Barra de ondas sonoras | Framer Motion |
| Navegação entre páginas | Scan horizontal (exit/enter) | Framer Motion `AnimatePresence` |
| Hover em botões | Glow neon + scale leve | CSS + Framer Motion |
| Métricas e contadores | Counters animados ao entrar na view | Framer Motion + `useInView` |
| Checkboxes | Tick animado + linha riscada | Framer Motion |
| Status indicators | Ping pulsante contínuo | Tailwind `animate-ping` |
| Saving nota | Flash verde no editor | Framer Motion |
| Boot checklist | Itens aparecem sequencialmente | Framer Motion `staggerChildren` |

---

## Contexto da IA (Claude API)

O Route Handler `POST /api/chat` deve:

1. Extrair keywords da mensagem do usuário
2. Buscar arquivos relevantes no vault por keyword (full-text simples)
3. Montar o contexto com:
   - Sempre presentes: `CLAUDE.md` raiz + `(C) Painel de Execucao.md` + `(C) Registro de Decisoes.md`
   - Dinâmicos: até 5 arquivos mais relevantes pela busca
4. Enviar para Claude com streaming e retornar via SSE

**System prompt base:**
```
Você é JARVIS, o assistente pessoal de Leonardo de Saboia.
Você tem acesso ao segundo cérebro dele — um vault Obsidian com notas estratégicas, projetos e decisões.
Seja direto, objetivo e crítico quando necessário. Evite paredes de texto.
Responda sempre em português brasileiro.

Contexto atual do vault:
[VAULT_CONTEXT_AQUI]
```

---

## Configuração e Ambiente

Arquivo `.env.local` na raiz do projeto Next.js:

```env
# Vault
VAULT_PATH=/caminho/absoluto/para/o/vault

# Claude API
ANTHROPIC_API_KEY=sk-ant-...

# ElevenLabs (opcional)
ELEVENLABS_API_KEY=...
ELEVENLABS_VOICE_ID=...

# Instagram
INSTAGRAM_ACCESS_TOKEN=...
INSTAGRAM_USER_ID=...

# TikTok
TIKTOK_ACCESS_TOKEN=...
```

---

## Requisitos Não-Funcionais

- **Performance:** vault com centenas de arquivos deve carregar o grafo em menos de 3 segundos; usar `cache` dos Route Handlers do Next.js onde possível
- **Responsividade:** desktop-first, funcional em telas 1280px+ (não precisa ser mobile)
- **Persistência:** todas as edições salvas diretamente nos `.md` do vault via `fs/promises` — sem banco de dados
- **Segurança:** aplicação roda apenas em localhost; dados enviados a terceiros apenas via APIs configuradas no `.env.local`
- **Hot-reload do vault:** `chokidar` no servidor Next.js para invalidar cache e notificar o frontend via polling ou SSE quando arquivos mudam
- **Graceful degradation:** APIs sociais ausentes → seção de métricas com estado vazio e instruções; ElevenLabs ausente → fallback para TTS nativo; Claude ausente → chat mostra erro claro

---

## Ordem de Implementação Recomendada

1. Setup Next.js 14 + TypeScript + Tailwind + tema neon + fontes + estrutura de pastas
2. Tela de Boot — matrix rain + typewriter + checklist animada
3. Layout com sidebar + Route Handlers básicos do vault (`/api/vault`, `/api/health`)
4. Explorador de notas + Editor CodeMirror com save funcionando
5. Grafo 3D interativo com dados reais do vault
6. Interface de Chat + integração Claude API com streaming SSE
7. Voz: Speech-to-Text + Text-to-Speech (ElevenLabs + fallback)
8. Dashboard de projetos (lendo dados dos CLAUDEs de cada projeto)
9. Métricas sociais (Instagram + TikTok APIs)
10. Animações finais, polish visual e ajustes de performance
