"use client";
/* eslint-disable @next/next/no-img-element */
import HudCard from "@/components/ui/HudCard";

export interface SocialStoryData {
  id: string;
  mediaType: string | null;
  thumbnail: string | null;
  permalink: string | null;
  timestamp: string;
  impressions: number;
  reach: number;
  exits: number;
  replies: number;
  tapsForward: number;
  tapsBack: number;
}

const fmt = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

export default function StoryCard({
  story,
  delay,
}: {
  story: SocialStoryData;
  delay?: number;
}) {
  return (
    <HudCard delay={delay}>
      <div className="flex gap-4">
        {story.thumbnail && (
          <img
            src={story.thumbnail}
            alt=""
            className="h-20 w-20 shrink-0 border border-[rgba(0,255,65,0.2)] object-cover grayscale-[40%]"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-text-dim">
            <span className="text-node-journal">
              {story.mediaType ?? "story"}
            </span>
            · {new Date(story.timestamp).toLocaleString("pt-BR")}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-5">
            <span title="Impressões">👁 {fmt(story.impressions)}</span>
            <span title="Alcance">⊙ {fmt(story.reach)}</span>
            <span title="Saídas">↩ {fmt(story.exits)}</span>
            <span title="Respostas">💬 {fmt(story.replies)}</span>
            <span title="Avançar / Voltar">
              ⏭ {fmt(story.tapsForward)} / ⏮ {fmt(story.tapsBack)}
            </span>
          </div>
        </div>
      </div>
    </HudCard>
  );
}
