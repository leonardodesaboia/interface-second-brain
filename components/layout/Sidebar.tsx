"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import GlitchText from "@/components/ui/GlitchText";
import { useJarvisStore } from "@/store";

const NAV = [
  { href: "/dashboard", label: "DASHBOARD", icon: "◈" },
  { href: "/chat", label: "JARVIS", icon: "◉" },
  { href: "/agents", label: "AGENTS", icon: "⬢" },
  { href: "/graph", label: "GRAPH", icon: "⬡" },
  { href: "/explorer", label: "EXPLORER", icon: "▤" },
  { href: "/projects", label: "PROJECTS", icon: "▣" },
  { href: "/metrics", label: "METRICS", icon: "∿" },
  { href: "/calendar", label: "CALENDAR", icon: "◷" },
  { href: "/content", label: "CONTENT", icon: "▦" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { voiceEnabled, toggleVoice } = useJarvisStore();

  return (
    <aside className="flex h-screen w-52 shrink-0 flex-col border-r border-[rgba(0,255,65,0.2)] bg-black/70">
      <div className="border-b border-[rgba(0,255,65,0.2)] px-4 py-5">
        <Link href="/dashboard" className="block text-lg font-bold tracking-[0.25em]">
          <GlitchText text="JARVIS" />
        </Link>
        <p className="mt-1 text-[10px] tracking-widest text-text-dim">
          SECOND BRAIN v1.0
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex items-center gap-3 px-3 py-2 text-xs tracking-[0.2em] transition-all duration-150 ${
                active
                  ? "text-neon text-glow bg-[rgba(0,255,65,0.08)]"
                  : "text-text-dim hover:text-neon hover:bg-[rgba(0,255,65,0.04)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nav-indicator"
                  className="absolute left-0 top-0 h-full w-0.5 bg-neon shadow-[0_0_8px_rgba(0,255,65,0.8)]"
                />
              )}
              <span>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[rgba(0,255,65,0.2)] p-3">
        <button
          onClick={toggleVoice}
          className={`flex w-full items-center justify-between px-3 py-2 text-[10px] tracking-[0.2em] border transition-all ${
            voiceEnabled
              ? "border-[rgba(0,255,65,0.4)] text-neon box-glow"
              : "border-[rgba(0,255,65,0.15)] text-text-dim"
          }`}
        >
          VOICE OUTPUT
          <span>{voiceEnabled ? "ON" : "OFF"}</span>
        </button>
      </div>
    </aside>
  );
}
