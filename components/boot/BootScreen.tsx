"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import MatrixRain from "./MatrixRain";
import GlitchText from "@/components/ui/GlitchText";
import TypewriterText from "@/components/ui/TypewriterText";
import { useJarvisStore, type Health } from "@/store";

interface CheckItem {
  label: string;
  key: keyof Health | "core";
  optional?: boolean;
}

const CHECKS: CheckItem[] = [
  { label: "CORE SYSTEMS", key: "core" },
  { label: "VAULT CONNECTED", key: "vault" },
  { label: "AI ONLINE", key: "claude" },
  { label: "SOCIAL APIS", key: "instagram", optional: true },
  { label: "VOICE SYNTHESIS", key: "elevenlabs", optional: true },
];

export default function BootScreen() {
  const router = useRouter();
  const { setBooted, setHealth } = useJarvisStore();
  const [health, setLocalHealth] = useState<Health | null>(null);
  const [step, setStep] = useState(0); // checks revelados
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((h: Health) => {
        setLocalHealth(h);
        setHealth(h);
      })
      .catch(() => setLocalHealth(null));
  }, [setHealth]);

  // revela um item da checklist a cada 450ms após o header
  useEffect(() => {
    if (!health) return;
    if (step >= CHECKS.length) {
      const t = setTimeout(() => setExiting(true), 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStep((s) => s + 1), 450);
    return () => clearTimeout(t);
  }, [health, step]);

  useEffect(() => {
    if (!exiting) return;
    const t = setTimeout(() => {
      setBooted(true);
      router.push("/dashboard");
    }, 600);
    return () => clearTimeout(t);
  }, [exiting, setBooted, router]);

  const statusFor = (c: CheckItem): { mark: string; cls: string } => {
    if (!health) return { mark: "...", cls: "text-text-dim" };
    if (c.key === "core") return { mark: "✓", cls: "text-neon" };
    const ok =
      c.key === "instagram"
        ? health.instagram || health.tiktok
        : health[c.key];
    if (ok) return { mark: "✓", cls: "text-neon" };
    return c.optional
      ? { mark: "—", cls: "text-warn" }
      : { mark: "✗", cls: "text-alert" };
  };

  return (
    <AnimatePresence>
      {!exiting ? (
        <motion.div
          key="boot"
          exit={{ opacity: 0, scaleY: 0.005 }}
          transition={{ duration: 0.5, ease: "easeIn" }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black"
        >
          <MatrixRain fade={step >= CHECKS.length} />
          <div className="relative z-10 w-[560px] max-w-[90vw] border border-[rgba(0,255,65,0.25)] bg-black/85 p-8 hud-clip">
            <h1 className="mb-1 text-2xl font-bold tracking-[0.3em]">
              <GlitchText text="J.A.R.V.I.S" />
            </h1>
            <p className="mb-6 text-xs text-text-dim">
              <TypewriterText text="> initializing second brain interface v1.0 ..." cursor />
            </p>
            <ul className="space-y-2 text-sm">
              {CHECKS.slice(0, step).map((c, i) => {
                const s = statusFor(c);
                return (
                  <motion.li
                    key={c.label}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex gap-3"
                  >
                    <span className={s.cls}>[{s.mark}]</span>
                    <span className={s.mark === "✓" ? "text-neon" : "text-text-dim"}>
                      {c.label}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
            {!health && (
              <p className="mt-4 animate-pulse text-xs text-text-dim">
                CONNECTING...
              </p>
            )}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
