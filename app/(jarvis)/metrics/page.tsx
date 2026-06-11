"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import GlitchText from "@/components/ui/GlitchText";
import HudCard from "@/components/ui/HudCard";
import NeonButton from "@/components/ui/NeonButton";
import NeonChart from "@/components/ui/NeonChart";
import PostCard, { type SocialPostData } from "@/components/metrics/PostCard";
import StoryCard, { type SocialStoryData } from "@/components/metrics/StoryCard";

interface SocialAccount {
  username: string | null;
  name: string | null;
  biography: string | null;
  profilePicture: string | null;
  followersCount: number | null;
  followsCount: number | null;
  mediaCount: number | null;
}

interface SocialData {
  configured: boolean;
  error?: string;
  account: SocialAccount | null;
  followers: number | null;
  posts: SocialPostData[];
  stories: SocialStoryData[];
}

interface MetricsSnapshot {
  date: string;
  igFollowers: number | null;
  igPosts: number | null;
  igAvgEngagement: number | null;
  ttVideos: number | null;
  ttAvgEngagement: number | null;
}

type Platform = "all" | "instagram" | "tiktok";
type Period = 7 | 30 | 90 | "all";

const REFRESH_MS = 30 * 60 * 1000;

export default function MetricsPage() {
  const [instagram, setInstagram] = useState<SocialData | null>(null);
  const [tiktok, setTiktok] = useState<SocialData | null>(null);
  const [history, setHistory] = useState<MetricsSnapshot[]>([]);
  const [platform, setPlatform] = useState<Platform>("all");
  const [period, setPeriod] = useState<Period>("all");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/social/instagram").then((r) => r.json()),
      fetch("/api/social/tiktok").then((r) => r.json()),
      fetch("/api/social/history").then((r) => r.json()),
    ])
      .then(([ig, tt, hist]) => {
        setInstagram(ig);
        setTiktok(tt);
        setHistory(hist.history ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const configured =
    (instagram?.configured ?? false) || (tiktok?.configured ?? false);

  const posts = useMemo(() => {
    const all = [
      ...(platform !== "tiktok" ? instagram?.posts ?? [] : []),
      ...(platform !== "instagram" ? tiktok?.posts ?? [] : []),
    ];
    const cutoff =
      period === "all" ? 0 : Date.now() - period * 24 * 60 * 60 * 1000;
    return all
      .filter((p) => new Date(p.timestamp).getTime() >= cutoff)
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
  }, [instagram, tiktok, platform, period]);

  const ranking = useMemo(
    () => [...posts].sort((a, b) => b.engagementRate - a.engagementRate),
    [posts]
  );

  const chartData = useMemo(
    () =>
      [...posts]
        .reverse()
        .map((p) => ({
          data: new Date(p.timestamp).toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
          }),
          engajamento: p.engagementRate,
        })),
    [posts]
  );

  const growthData = useMemo(
    () =>
      history.map((s) => ({
        data: new Date(`${s.date}T12:00:00`).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
        }),
        seguidores: s.igFollowers ?? 0,
        engajamento: s.igAvgEngagement ?? 0,
      })),
    [history]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">
            <GlitchText text="METRICS" />
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.25em] text-text-dim">
            posts · engajamento · crescimento
          </p>
        </div>
        <NeonButton onClick={load} disabled={loading}>
          {loading ? "sincronizando..." : "⟳ refresh"}
        </NeonButton>
      </header>

      {!configured ? (
        <HudCard title="Configuração necessária" accent="warn">
          <div className="space-y-3 text-xs text-text-dim">
            <p>
              Nenhuma API social configurada. Para ativar as métricas, adicione
              ao <span className="text-neon">.env.local</span>:
            </p>
            <pre className="border border-[rgba(0,255,65,0.2)] bg-black p-3 text-[11px] text-neon">
{`# Instagram Graph API (conta business/creator)
INSTAGRAM_ACCESS_TOKEN=...
INSTAGRAM_USER_ID=...

# TikTok API (developers.tiktok.com)
TIKTOK_ACCESS_TOKEN=...`}
            </pre>
            <p>
              Instagram: crie um app em developers.facebook.com, conecte a conta
              business e gere um token de longa duração com permissões{" "}
              <span className="text-neon">instagram_basic</span> e{" "}
              <span className="text-neon">instagram_manage_insights</span>.
            </p>
            <p>Reinicie o servidor após editar o .env.local.</p>
          </div>
        </HudCard>
      ) : (
        <>
          {instagram?.account && (
            <HudCard title="Conta Instagram">
              <div className="flex items-center gap-4">
                {instagram.account.profilePicture && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={instagram.account.profilePicture}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-full border border-[rgba(0,255,65,0.2)] object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-neon">
                    @{instagram.account.username}
                  </p>
                  {instagram.account.name && (
                    <p className="text-xs text-text-dim">{instagram.account.name}</p>
                  )}
                  {instagram.account.biography && (
                    <p className="mt-1 whitespace-pre-line text-[11px] text-text-dim/80">
                      {instagram.account.biography}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px]">
                    <span>
                      seguidores:{" "}
                      <span className="font-bold text-neon">
                        {new Intl.NumberFormat("pt-BR").format(
                          instagram.account.followersCount ?? 0
                        )}
                      </span>
                    </span>
                    <span>
                      seguindo:{" "}
                      <span className="font-bold text-neon">
                        {new Intl.NumberFormat("pt-BR").format(
                          instagram.account.followsCount ?? 0
                        )}
                      </span>
                    </span>
                    <span>
                      posts:{" "}
                      <span className="font-bold text-neon">
                        {new Intl.NumberFormat("pt-BR").format(
                          instagram.account.mediaCount ?? 0
                        )}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </HudCard>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {(["all", "instagram", "tiktok"] as Platform[]).map((p) => (
              <button
                key={p}
                onClick={() => setPlatform(p)}
                className={`border px-3 py-1.5 text-[10px] uppercase tracking-widest transition-all ${
                  platform === p
                    ? "border-neon text-neon box-glow"
                    : "border-[rgba(0,255,65,0.2)] text-text-dim hover:text-neon"
                }`}
              >
                {p === "all" ? "todas" : p}
              </button>
            ))}
            <span className="mx-2 text-text-dim/40">|</span>
            {(["all", 7, 30, 90] as Period[]).map((d) => (
              <button
                key={d}
                onClick={() => setPeriod(d)}
                className={`border px-3 py-1.5 text-[10px] uppercase tracking-widest transition-all ${
                  period === d
                    ? "border-neon text-neon box-glow"
                    : "border-[rgba(0,255,65,0.2)] text-text-dim hover:text-neon"
                }`}
              >
                {d === "all" ? "tudo" : `${d}d`}
              </button>
            ))}
            {instagram?.followers !== null && instagram?.followers !== undefined && (
              <span className="ml-auto text-xs text-text-dim">
                seguidores IG:{" "}
                <span className="font-bold text-neon">
                  {new Intl.NumberFormat("pt-BR").format(instagram.followers)}
                </span>
              </span>
            )}
          </div>

          {(instagram?.error || tiktok?.error) && (
            <p className="border border-[rgba(255,204,0,0.3)] bg-[rgba(255,204,0,0.05)] p-3 text-xs text-warn">
              {instagram?.error && `Instagram: ${instagram.error}. `}
              {tiktok?.error && `TikTok: ${tiktok.error}`}
            </p>
          )}

          <section className="grid gap-4 lg:grid-cols-2">
            <HudCard title="Crescimento · seguidores IG">
              {growthData.length >= 2 ? (
                <NeonChart data={growthData} xKey="data" yKey="seguidores" height={180} />
              ) : (
                <p className="text-xs text-text-dim">
                  Coletando 1 snapshot por dia — o gráfico aparece a partir do
                  2º dia de dados ({history.length} coletado
                  {history.length === 1 ? "" : "s"} até agora).
                </p>
              )}
            </HudCard>
            <HudCard title="Crescimento · engajamento médio IG (%)">
              {growthData.length >= 2 ? (
                <NeonChart data={growthData} xKey="data" yKey="engajamento" height={180} />
              ) : (
                <p className="text-xs text-text-dim">
                  Histórico em construção — engajamento médio diário dos posts.
                </p>
              )}
            </HudCard>
          </section>

          {posts.length === 0 ? (
            <p className="text-xs text-text-dim">
              Nenhum post no período selecionado.
            </p>
          ) : (
            <>
              <HudCard title="Engajamento por post">
                <NeonChart data={chartData} xKey="data" yKey="engajamento" />
              </HudCard>

              <section className="space-y-3">
                <h2 className="text-xs uppercase tracking-[0.25em] text-text-dim">
                  Ranking por engajamento
                </h2>
                {ranking.map((p, i) => (
                  <PostCard key={p.id} post={p} rank={i + 1} delay={i * 0.05} />
                ))}
              </section>
            </>
          )}

          {platform !== "tiktok" && (
            <section className="space-y-3">
              <h2 className="text-xs uppercase tracking-[0.25em] text-text-dim">
                Stories ativos (Instagram)
              </h2>
              {instagram?.stories && instagram.stories.length > 0 ? (
                instagram.stories.map((s, i) => (
                  <StoryCard key={s.id} story={s} delay={i * 0.05} />
                ))
              ) : (
                <p className="text-xs text-text-dim">
                  Nenhum story ativo no momento (stories somem após 24h).
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
