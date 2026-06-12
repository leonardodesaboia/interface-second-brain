import "server-only";
import { readRaw } from "./vault";
import { PAINEL_NOTE_PATH } from "./vault-paths";

export const PAINEL_PATH = PAINEL_NOTE_PATH;

export interface PainelTask {
  text: string; // texto sem o "- [ ] "
  done: boolean;
  line: number; // índice da linha no arquivo (para toggle)
  section: string;
}

export interface ScoreRow {
  frente: string;
  indicador: string;
  atual: string;
  alvo: string;
}

export interface Blocker {
  bloqueio: string;
  frente: string;
  proximaAcao: string;
}

export interface Painel {
  semana: string;
  foco: string;
  placar: ScoreRow[];
  tarefas: PainelTask[];
  bloqueios: Blocker[];
  raw: string;
}

/** Remove [[wikilinks]] mantendo o alias ou o basename. */
export function stripWikilinks(s: string): string {
  return s
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, (_, t: string) => t.split("/").pop() ?? t)
    .trim();
}

function parseTableRows(lines: string[], startIdx: number): string[][] {
  const rows: string[][] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l.startsWith("|")) {
      if (rows.length > 0) break;
      if (l === "") continue;
      break;
    }
    if (/^\|[\s\-:|]+\|$/.test(l)) continue; // separador
    rows.push(
      l
        .split("|")
        .slice(1, -1)
        .map((c) => stripWikilinks(c.trim()))
    );
  }
  return rows.slice(1); // descarta header
}

export async function readPainel(): Promise<Painel | null> {
  const raw = await readRaw(PAINEL_PATH);
  if (raw === null) return null;
  const lines = raw.split("\n");

  let semana = "";
  let foco = "";
  const tarefas: PainelTask[] = [];
  let placar: ScoreRow[] = [];
  let bloqueios: Blocker[] = [];
  let section = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = line.match(/^#{2,3}\s+(.*)/);
    if (h) {
      section = h[1].trim();
      if (section === "Placar") {
        const rows = parseTableRows(lines, i + 1);
        placar = rows
          .filter((r) => r.length >= 4)
          .map((r) => ({ frente: r[0], indicador: r[1], atual: r[2], alvo: r[3] }));
      }
      if (section === "Bloqueios") {
        const rows = parseTableRows(lines, i + 1);
        bloqueios = rows
          .filter((r) => r.length >= 3)
          .map((r) => ({ bloqueio: r[0], frente: r[1], proximaAcao: r[2] }));
      }
      continue;
    }

    const semanaM = line.match(/\*\*Semana:\*\*\s*(.+)/);
    if (semanaM) semana = semanaM[1].trim();
    const focoM = line.match(/\*\*Foco da semana:\*\*\s*(.+)/);
    if (focoM) foco = focoM[1].trim();

    const task = line.match(/^\s*-\s*\[( |x|X)\]\s*(.+)/);
    if (task && /Resultado|Acoes|Ações|Hoje/i.test(section)) {
      tarefas.push({
        text: stripWikilinks(task[2]),
        done: task[1].toLowerCase() === "x",
        line: i,
        section,
      });
    }
  }

  return { semana, foco, placar, tarefas, bloqueios, raw };
}

/** Alterna o checkbox na linha indicada e retorna o novo conteúdo do arquivo. */
export function toggleCheckbox(raw: string, lineIdx: number): string | null {
  const lines = raw.split("\n");
  const line = lines[lineIdx];
  if (!line || !/-\s*\[( |x|X)\]/.test(line)) return null;
  lines[lineIdx] = /-\s*\[\s\]/.test(line)
    ? line.replace(/-\s*\[\s\]/, "- [x]")
    : line.replace(/-\s*\[(x|X)\]/, "- [ ]");
  return lines.join("\n");
}
