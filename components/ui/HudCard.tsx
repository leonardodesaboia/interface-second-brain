"use client";
import { motion } from "framer-motion";
import { ReactNode } from "react";

interface HudCardProps {
  title?: string;
  children: ReactNode;
  className?: string;
  accent?: "neon" | "alert" | "warn";
  delay?: number;
}

const ACCENT = {
  neon: { border: "rgba(0,255,65,0.25)", text: "#00ff41" },
  alert: { border: "rgba(255,0,0,0.4)", text: "#ff0000" },
  warn: { border: "rgba(255,204,0,0.4)", text: "#ffcc00" },
};

export default function HudCard({
  title,
  children,
  className = "",
  accent = "neon",
  delay = 0,
}: HudCardProps) {
  const c = ACCENT[accent];
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className={`hud-clip relative bg-black/60 transition-shadow hover:box-glow ${className}`}
      style={{ border: `1px solid ${c.border}` }}
    >
      {title && (
        <header
          className="flex items-center gap-2 px-4 py-2 text-xs tracking-[0.25em] uppercase"
          style={{ borderBottom: `1px solid ${c.border}`, color: c.text }}
        >
          <span className="inline-block h-1.5 w-1.5" style={{ background: c.text }} />
          {title}
        </header>
      )}
      <div className="p-4">{children}</div>
    </motion.section>
  );
}
