export const DEFAULT_OBSIDIAN_VAULT_NAME = "Second-brain";

export const NEW_NOTE_FOLDER = "00 Notes/Inbox";

export const PAINEL_NOTE_PATH = "00 Notes/Maps/(C) Painel de Execucao.md";
export const REGISTRO_DECISOES_NOTE_PATH =
  "00 Notes/Maps/(C) Registro de Decisoes.md";

export const REVIEW_DIR_CANDIDATES = [
  "00 Notes/Reviews",
  "04 Reviews",
] as const;

export const CONTENT_PROJECT_DIR_CANDIDATES = [
  "03 Projects/Conteúdo Pessoal",
  "03 Projects/Conteudo Pessoal",
] as const;

export const PROJECT_DEFINITIONS = [
  { name: "AllSet", dirCandidates: ["03 Projects/AllSet"] },
  { name: "Eleva", dirCandidates: ["03 Projects/Eleva - freelancer"] },
  {
    name: "Conteúdo Pessoal",
    dirCandidates: CONTENT_PROJECT_DIR_CANDIDATES,
  },
  { name: "Plataforma 3D", dirCandidates: ["03 Projects/Plataforma 3D"] },
] as const;
