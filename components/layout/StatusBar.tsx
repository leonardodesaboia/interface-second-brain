"use client";
import { useEffect, useState } from "react";
import PingIndicator from "@/components/ui/PingIndicator";
import { useJarvisStore } from "@/store";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!now) return <span className="text-text-dim">--:--:--</span>;
  return (
    <span className="tabular-nums text-neon text-glow">
      {now.toLocaleTimeString("pt-BR")}
    </span>
  );
}

export default function StatusBar() {
  const { health, setHealth, speaking, listening } = useJarvisStore();

  useEffect(() => {
    const load = () =>
      fetch("/api/health")
        .then((r) => r.json())
        .then(setHealth)
        .catch(() => {});
    if (!health) load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-[rgba(0,255,65,0.2)] bg-black/80 px-4 text-[10px]">
      <div className="flex items-center gap-4">
        <PingIndicator on={!!health?.vault} label="VAULT" />
        <PingIndicator on={!!health?.claude} label="AI" />
        <PingIndicator on={!!health?.instagram || !!health?.tiktok} label="SOCIAL" />
        <PingIndicator on={!!health?.elevenlabs} label="TTS" />
      </div>
      <div className="flex items-center gap-4">
        {listening && (
          <span className="animate-pulse text-neon">● LISTENING</span>
        )}
        {speaking && <span className="animate-pulse text-neon">∿ SPEAKING</span>}
        <Clock />
      </div>
    </footer>
  );
}
