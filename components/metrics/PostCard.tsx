"use client";
/* eslint-disable @next/next/no-img-element */
import HudCard from "@/components/ui/HudCard";

export interface SocialPostData {
  id: string;
  platform: "instagram" | "tiktok";
  caption: string;
  thumbnail: string | null;
  permalink: string | null;
  timestamp: string;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagementRate: number;
}

const fmt = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

export default function PostCard({
  post,
  rank,
  delay,
}: {
  post: SocialPostData;
  rank?: number;
  delay?: number;
}) {
  return (
    <HudCard delay={delay}>
      <div className="flex gap-4">
        {post.thumbnail && (
          <img
            src={post.thumbnail}
            alt=""
            className="h-20 w-20 shrink-0 border border-[rgba(0,255,65,0.2)] object-cover grayscale-[40%]"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-text-dim">
            {rank !== undefined && (
              <span className="font-bold text-warn">#{rank}</span>
            )}
            <span className={post.platform === "instagram" ? "text-node-journal" : "text-node-project"}>
              {post.platform}
            </span>
            · {new Date(post.timestamp).toLocaleDateString("pt-BR")}
          </p>
          <p className="mt-1 truncate text-xs text-text-dim">
            {post.caption || "(sem legenda)"}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-6">
            <span title="Impressões">👁 {fmt(post.impressions)}</span>
            <span title="Alcance">⊙ {fmt(post.reach)}</span>
            <span title="Curtidas">♥ {fmt(post.likes)}</span>
            <span title="Comentários">💬 {fmt(post.comments)}</span>
            <span title="Compartilhamentos">↗ {fmt(post.shares)}</span>
            <span className="font-bold text-neon" title="Engajamento">
              {post.engagementRate}%
            </span>
          </div>
        </div>
      </div>
    </HudCard>
  );
}
