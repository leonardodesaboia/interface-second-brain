"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import GlitchText from "@/components/ui/GlitchText";
import NeonButton from "@/components/ui/NeonButton";

type ContentStatus = "ideia" | "rascunho" | "gravado" | "publicado";

interface ContentCard {
  path: string;
  title: string;
  status: ContentStatus;
  platform: string | null;
  date: string | null;
  permalink: string | null;
  modified: number;
}

interface SocialPost {
  id: string;
  permalink: string | null;
  likes: number;
  comments: number;
  engagementRate: number;
}

const COLUMNS: { status: ContentStatus; label: string }[] = [
  { status: "ideia", label: "💡 Ideias" },
  { status: "rascunho", label: "✍ Rascunho" },
  { status: "gravado", label: "🎬 Gravado" },
  { status: "publicado", label: "🚀 Publicado" },
];

const PLATFORM_COLORS: Record<string, string> = {
  linkedin: "text-[#0a66c2]",
  instagram: "text-node-journal",
  tiktok: "text-node-project",
};

const PLATFORM_OPTIONS = [
  { value: "", label: "rede" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "linkedin", label: "LinkedIn" },
] as const;

export default function ContentPage() {
  const [cards, setCards] = useState<ContentCard[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<ContentStatus | null>(null);
  const [adding, setAdding] = useState<ContentStatus | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newPlatform, setNewPlatform] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/content")
      .then((r) => r.json())
      .then((d) => setCards(d.cards ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
    Promise.all([
      fetch("/api/social/instagram").then((r) => r.json()),
      fetch("/api/social/tiktok").then((r) => r.json()),
    ])
      .then(([ig, tt]) =>
        setSocialPosts([...(ig.posts ?? []), ...(tt.posts ?? [])])
      )
      .catch(() => {});
  }, []);

  useEffect(load, [load]);

  const metricsFor = useMemo(() => {
    return (card: ContentCard): SocialPost | null => {
      if (!card.permalink) return null;
      return (
        socialPosts.find(
          (p) => p.permalink && card.permalink!.includes(p.permalink)
        ) ??
        socialPosts.find(
          (p) => p.permalink && p.permalink.includes(card.permalink!)
        ) ??
        null
      );
    };
  }, [socialPosts]);

  const moveCard = async (path: string, status: ContentStatus) => {
    const card = cards.find((c) => c.path === path);
    if (!card || card.status === status) return;
    // otimista
    setCards((cs) => cs.map((c) => (c.path === path ? { ...c, status } : c)));
    const res = await fetch("/api/content", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, status }),
    });
    if (!res.ok) load(); // reverte recarregando
  };

  const addCard = async (status: ContentStatus) => {
    if (!newTitle.trim()) return;
    await fetch("/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        status,
        platform: newPlatform || undefined,
      }),
    });
    setNewTitle("");
    setNewPlatform("");
    setAdding(null);
    load();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wide">
            <GlitchText text="CONTENT" />
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.25em] text-text-dim">
            pipeline de conteúdo · ideia → publicado
          </p>
        </div>
        <NeonButton onClick={load} disabled={loading}>
          {loading ? "sincronizando..." : "⟳ refresh"}
        </NeonButton>
      </header>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colCards = cards.filter((c) => c.status === col.status);
          return (
            <div
              key={col.status}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(col.status);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                if (dragging) moveCard(dragging, col.status);
                setDragging(null);
              }}
              className={`flex min-h-[60vh] flex-col border bg-black/40 transition-colors ${
                dragOver === col.status
                  ? "border-neon"
                  : "border-[rgba(0,255,65,0.15)]"
              }`}
            >
              <header className="flex items-center justify-between border-b border-[rgba(0,255,65,0.15)] px-3 py-2">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neon">
                  {col.label}
                  <span className="ml-2 text-text-dim">{colCards.length}</span>
                </h2>
                <button
                  onClick={() =>
                    setAdding(adding === col.status ? null : col.status)
                  }
                  className="text-text-dim transition-colors hover:text-neon"
                  title="Adicionar card"
                >
                  +
                </button>
              </header>

              {adding === col.status && (
                <div className="border-b border-[rgba(0,255,65,0.15)] p-2">
                  <div className="space-y-2">
                    <input
                      autoFocus
                      className="w-full border border-[rgba(0,255,65,0.25)] bg-black px-2 py-1.5 text-xs outline-none focus:border-neon"
                      placeholder="Título do conteúdo…"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") addCard(col.status);
                        if (e.key === "Escape") setAdding(null);
                      }}
                    />
                    <select
                      className="w-full border border-[rgba(0,255,65,0.25)] bg-black px-2 py-1.5 text-xs text-neon outline-none focus:border-neon"
                      value={newPlatform}
                      onChange={(e) => setNewPlatform(e.target.value)}
                    >
                      {PLATFORM_OPTIONS.map((opt) => (
                        <option key={opt.value || "none"} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex-1 space-y-2 p-2">
                {colCards.map((card) => {
                  const metrics = metricsFor(card);
                  return (
                    <div
                      key={card.path}
                      draggable
                      onDragStart={() => setDragging(card.path)}
                      onDragEnd={() => setDragging(null)}
                      className={`cursor-grab border bg-black/70 p-2.5 transition-all active:cursor-grabbing ${
                        dragging === card.path
                          ? "border-neon opacity-50"
                          : "border-[rgba(0,255,65,0.2)] hover:border-[rgba(0,255,65,0.5)]"
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <Link
                          href={`/editor/${card.path
                            .split("/")
                            .map(encodeURIComponent)
                            .join("/")}`}
                          className="block text-xs text-text-dim transition-colors hover:text-neon"
                        >
                          {card.title}
                        </Link>
                        {card.platform && (
                          <span
                            className={`shrink-0 rounded-full border border-current px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] ${
                              PLATFORM_COLORS[card.platform] ?? "text-neon"
                            }`}
                          >
                            {card.platform}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-text-dim/60">
                        {card.date && <span>{card.date}</span>}
                        {metrics && (
                          <span className="text-neon">
                            ♥ {metrics.likes} · 💬 {metrics.comments} ·{" "}
                            {metrics.engagementRate}%
                          </span>
                        )}
                        {card.permalink && !metrics && (
                          <a
                            href={card.permalink}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-neon"
                          >
                            ↗ post
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
                {colCards.length === 0 && (
                  <p className="px-1 py-2 text-[10px] text-text-dim/40">
                    arraste cards para cá
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[10px] text-text-dim/60">
        Cada card é uma nota no vault (03 Projects/Conteúdo Pessoal). Mover um
        card grava o <span className="text-neon">status</span> no frontmatter.
        A rede fica salva no frontmatter como{" "}
        <span className="text-neon">platform</span> e aparece como tag no
        card. Para ligar um card publicado às métricas, adicione{" "}
        <span className="text-neon">permalink:</span> com a URL do post no
        frontmatter da nota.
      </p>
    </div>
  );
}
