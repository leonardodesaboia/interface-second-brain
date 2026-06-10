"use client";
import { motion } from "framer-motion";

export default function VoiceWaveform({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="flex h-5 items-center gap-0.5">
      {Array.from({ length: 9 }).map((_, i) => (
        <motion.span
          key={i}
          className="w-0.5 bg-neon"
          animate={{ height: ["20%", "95%", "35%", "80%", "20%"] }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            delay: i * 0.08,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}
