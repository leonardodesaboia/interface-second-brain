<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Notas no vault Obsidian (padrão obrigatório)

Qualquer `.md` criado ou editado no vault `~/Desktop/Second-brain` deve se conectar ao grafo do Obsidian. A fonte única do padrão é `lib/obsidian-style.ts` (`OBSIDIAN_STYLE_PROMPT`) — leia antes de escrever notas. Resumo:

- Primeira menção a projeto/pessoa/plataforma/conceito que existe como nota vira `[[wikilink]]`; use o nome exato do arquivo, **sem acento** (`[[Conteudo Pessoal]]`, não `[[Conteúdo Pessoal]]`) e com prefixo `(C) ` quando o arquivo tiver.
- Toda nota nova precisa de pelo menos 1 wikilink (na dúvida, linke o projeto/área: `[[AllSet]]`, `[[Eleva]]`, `[[TCC]]`, `[[Conteudo Pessoal]]`).
- NÃO use wikilinks em títulos, blocos de código ou frontmatter; NÃO use `[texto](Nota.md)` para notas internas; NÃO remova frontmatter/tags/links existentes.
- O padrão vale só para o vault — NÃO aplique `[[wikilinks]]` em README/docs de repositórios de código (este incluso).

Prompts que geram notas via IA (Jarvis, review semanal, agentes da Central) já recebem o padrão por injeção via `withObsidianStyle()` — mantenha isso ao criar novos geradores.
