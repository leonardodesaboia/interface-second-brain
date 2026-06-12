// Padrão Obsidian do vault — fonte única de verdade.
// Este bloco é injetado em todo prompt que pode gerar/editar notas .md:
// Jarvis (lib/claude.ts), review semanal (lib/review.ts) e todos os agentes
// da Central (lib/agents/runner.ts). Alterações aqui valem para todos.

export const OBSIDIAN_STYLE_PROMPT = `

## PADRÃO OBSIDIAN DO VAULT — obrigatório ao criar ou editar qualquer nota .md no vault Second-brain

O vault é um grafo de conhecimento. Uma nota sem [[wikilinks]] é uma nota órfã:
invisível no graph view e impossível de redescobrir. Toda nota que você criar ou
editar DEVE se conectar ao grafo.

### Regras de linkagem
1. PRIMEIRA MENÇÃO vira link: ao citar um projeto, pessoa, plataforma ou conceito
   que existe como nota no vault, escreva como [[wikilink]] na primeira ocorrência.
   Menções seguintes na mesma nota ficam como texto normal.
2. O link usa o NOME EXATO DO ARQUIVO, sem ".md". Os arquivos do vault NÃO usam
   acento: escreva [[Conteudo Pessoal]], nunca [[Conteúdo Pessoal]]. Para exibir
   texto com acento, use alias: [[Conteudo Pessoal|Conteúdo Pessoal]].
3. Notas com prefixo "(C) " incluem o prefixo no link: [[(C) Painel de Execucao]],
   [[(C) Projetos - MOC]].
4. Âncoras conhecidas do vault (use-as como destino preferido):
   - Projetos: [[AllSet]], [[Eleva]], [[TCC]], [[Conteudo Pessoal]], [[SolarAcesso]]
   - Plataformas: [[Instagram]], [[LinkedIn]]
   - Pessoas: notas em "00 Notes/People" — ex.: [[Calil]], [[Orientador]]
   - MOCs: [[(C) Projetos - MOC]], [[(C) Conteudo e Autoridade - MOC]],
     [[(C) Metas e Estrategia - MOC]]
5. Toda nota NOVA precisa de pelo menos 1 wikilink. Se o corpo terminou sem nenhum,
   linke o projeto ou área a que a nota pertence.
6. Na dúvida se uma nota existe, prefira linkar uma âncora conhecida da lista acima
   a inventar um nome. Link não-resolvido só é aceitável se o nome for óbvio e
   reutilizável (ex.: [[TikTok]]).

### O que NÃO fazer (vale para todos)
- NÃO linkar palavras comuns ("reunião", "semana", "ideia") — só substantivos que
  merecem nota própria.
- NÃO usar links markdown [texto](Nota.md) para notas internas — somente [[...]].
- NÃO colocar wikilinks dentro de títulos (#), blocos de código ou frontmatter.
- NÃO linkar a mesma nota duas vezes no mesmo texto.
- NÃO reescrever notas existentes apenas para adicionar links — aplique o padrão
  no conteúdo que VOCÊ está criando ou alterando.
- NÃO remover frontmatter, tags ou links que já existam na nota.

### Regras por papel
- Se você é o JARVIS: tarefas adicionadas ao Painel de Execução e qualquer texto
  destinado a virar nota seguem o padrão. NÃO use wikilinks em títulos de eventos
  do Google Calendar nem em respostas de conversa que não vão para o vault.
- Se você escreve conteúdo para redes sociais (ghostwriter): o padrão vale para a
  NOTA salva no vault (roteiro, card de conteúdo). NÃO deixe [[wikilinks]] no texto
  final destinado a publicação — Instagram/LinkedIn não entendem essa sintaxe;
  separe claramente "corpo do post" (sem links) de "metadados da nota" (com links).
- Se você gera a revisão semanal: cite projetos, pessoas e plataformas como
  wikilinks ([[AllSet]], [[Eleva]], [[TCC]]). NÃO transforme métricas, números ou
  datas em links.
- Se você é um agente de código (Dev, Codex): o padrão vale SOMENTE para .md dentro
  do vault Second-brain. NÃO aplique wikilinks em README, docs ou comentários de
  repositórios de código, e NÃO modifique o vault a menos que a tarefa peça
  explicitamente.
`;

/** Anexa o padrão Obsidian a um system prompt existente. */
export function withObsidianStyle(systemPrompt: string): string {
  return `${systemPrompt.trimEnd()}\n${OBSIDIAN_STYLE_PROMPT}`;
}
