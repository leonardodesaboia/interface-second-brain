import "server-only";
import fs from "fs/promises";
import path from "path";
import { fetchInstagram, fetchTikTok, type SocialSummary } from "./social";

export interface MetricsSnapshot {
  date: string; // YYYY-MM-DD (America/Fortaleza)
  igFollowers: number | null;
  igPosts: number | null;
  igAvgEngagement: number | null;
  ttVideos: number | null;
  ttAvgEngagement: number | null;
}

const HISTORY_PATH = path.join(process.cwd(), "data", "metrics-history.json");

function todayLocal(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Fortaleza",
  });
}

function avgEngagement(s: SocialSummary): number | null {
  if (!s.configured || s.error || s.posts.length === 0) return null;
  const sum = s.posts.reduce((acc, p) => acc + p.engagementRate, 0);
  return Math.round((sum / s.posts.length) * 10) / 10;
}

async function readHistory(): Promise<MetricsSnapshot[]> {
  try {
    const raw = await fs.readFile(HISTORY_PATH, "utf-8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeHistory(history: MetricsSnapshot[]): Promise<void> {
  await fs.mkdir(path.dirname(HISTORY_PATH), { recursive: true });
  await fs.writeFile(HISTORY_PATH, JSON.stringify(history, null, 2), "utf-8");
}

/**
 * Retorna o histórico de métricas, coletando um snapshot do dia atual
 * caso ainda não exista (no máximo 1 por dia).
 */
export async function getMetricsHistory(): Promise<MetricsSnapshot[]> {
  const history = await readHistory();
  const today = todayLocal();

  if (!history.some((s) => s.date === today)) {
    const [ig, tt] = await Promise.all([fetchInstagram(), fetchTikTok()]);
    // só registra se ao menos uma rede respondeu com dados válidos
    const igOk = ig.configured && !ig.error;
    const ttOk = tt.configured && !tt.error && tt.posts.length > 0;
    if (igOk || ttOk) {
      history.push({
        date: today,
        igFollowers: igOk ? ig.followers : null,
        igPosts: igOk ? ig.posts.length : null,
        igAvgEngagement: avgEngagement(ig),
        ttVideos: ttOk ? tt.posts.length : null,
        ttAvgEngagement: avgEngagement(tt),
      });
      history.sort((a, b) => a.date.localeCompare(b.date));
      await writeHistory(history);
    }
  }

  return history;
}
