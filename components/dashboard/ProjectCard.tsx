"use client";
import Link from "next/link";
import HudCard from "@/components/ui/HudCard";

export default function ProjectCard({
  name,
  status,
  detail,
  delay = 0,
}: {
  name: string;
  status: string;
  detail?: string;
  delay?: number;
}) {
  return (
    <HudCard delay={delay} className="h-full">
      <Link href="/projects" className="block">
        <p className="text-sm font-bold uppercase tracking-wider text-neon">
          {name}
        </p>
        <p className="mt-1 text-xs text-warn">{status}</p>
        {detail && <p className="mt-2 text-xs text-text-dim">{detail}</p>}
      </Link>
    </HudCard>
  );
}
