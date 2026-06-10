# JARVIS // Second Brain

Interface web local estilo matrix/hacker para o vault Obsidian, com chat IA (Claude), grafo 3D de notas, editor Markdown e dashboards de execução.

## Rodando

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) — a tela de boot conecta ao vault e redireciona para o dashboard.

## Configuração (`.env.local`)

| Variável | Obrigatória | Função |
|---|---|---|
| `VAULT_PATH` | ✅ | Caminho absoluto do vault Obsidian |
| `OBSIDIAN_VAULT_NAME` | — | Nome do vault para o deep link "Abrir no Obsidian" |
| `ANTHROPIC_API_KEY` | — | **Deixe vazio para usar sua assinatura** (login do Claude Code). Preencha só para usar a API paga por token |
| `ELEVENLABS_API_KEY` (+ `ELEVENLABS_VOICE_ID` opcional) | — | Voz sintética (sem voice ID usa a voz padrão; sem key usa TTS nativo do navegador) |
| `INSTAGRAM_ACCESS_TOKEN` + `INSTAGRAM_USER_ID` | — | Métricas do Instagram (Graph API) |
| `TIKTOK_ACCESS_TOKEN` | — | Métricas do TikTok |

Sem as chaves opcionais, as seções correspondentes mostram instruções de configuração — nada quebra.

## Seções

- **`/dashboard`** — Painel de Execução lido do `(C) Painel de Execucao.md`: foco da semana, placar, tarefas com checkboxes que **salvam direto no .md**, bloqueios em vermelho
- **`/chat`** — JARVIS com streaming SSE; contexto automático do vault (CLAUDE.md + Painel + Decisões + busca por keywords). Voz: microfone `Ctrl+Space`, comandos "abrir grafo", "dashboard", "novo post", "buscar X"
- **`/graph`** — grafo 3D dos wikilinks com cores por tipo, filtros e painel de preview
- **`/explorer`** — árvore do vault, busca full-text e por tags
- **`/editor/[nota]`** — CodeMirror + preview, `Ctrl+S` salva no vault, autocomplete de `[[wikilinks]]`, templates de nota
- **`/projects`** — abas por projeto lendo o CLAUDE.md de cada pasta de `03 Projects/`
- **`/metrics`** — posts, engajamento e ranking (Instagram/TikTok), auto-refresh a cada 30min

## Stack

Next.js (App Router) · TypeScript · Tailwind v4 · Framer Motion · Zustand · react-force-graph-3d · CodeMirror 6 · Recharts · @anthropic-ai/sdk · gray-matter · chokidar (hot-reload do vault)

Sem banco de dados — toda persistência é direto nos `.md` do vault via `fs/promises`, com cache em memória invalidado por watcher.
