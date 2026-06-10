"use client";
import { useState } from "react";
import { motion } from "framer-motion";

export interface ChecklistItem {
  text: string;
  done: boolean;
  line: number;
  section: string;
}

export default function TaskChecklist({
  tasks,
  onToggled,
}: {
  tasks: ChecklistItem[];
  onToggled?: () => void;
}) {
  const [pending, setPending] = useState<number | null>(null);
  const [optimistic, setOptimistic] = useState<Record<number, boolean>>({});

  async function toggle(t: ChecklistItem) {
    setPending(t.line);
    setOptimistic((o) => ({ ...o, [t.line]: !(o[t.line] ?? t.done) }));
    try {
      const res = await fetch("/api/painel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ line: t.line }),
      });
      if (!res.ok) throw new Error();
      onToggled?.();
    } catch {
      setOptimistic((o) => ({ ...o, [t.line]: t.done }));
    } finally {
      setPending(null);
    }
  }

  return (
    <ul className="space-y-2">
      {tasks.map((t) => {
        const done = optimistic[t.line] ?? t.done;
        return (
          <li key={t.line}>
            <button
              onClick={() => toggle(t)}
              disabled={pending === t.line}
              className="group flex w-full items-start gap-3 text-left text-sm"
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-all ${
                  done
                    ? "border-neon bg-[rgba(0,255,65,0.15)] shadow-[0_0_8px_rgba(0,255,65,0.5)]"
                    : "border-[rgba(0,255,65,0.4)] group-hover:border-neon"
                }`}
              >
                {done && (
                  <motion.svg
                    viewBox="0 0 16 16"
                    className="h-3 w-3"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                  >
                    <motion.path
                      d="M3 8.5 L6.5 12 L13 4"
                      fill="none"
                      stroke="#00ff41"
                      strokeWidth="2.2"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.25 }}
                    />
                  </motion.svg>
                )}
              </span>
              <span className="relative text-text-dim transition-colors group-hover:text-neon">
                {t.text}
                <motion.span
                  className="absolute left-0 top-1/2 h-px bg-neon"
                  initial={false}
                  animate={{ width: done ? "100%" : "0%" }}
                  transition={{ duration: 0.25 }}
                />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
