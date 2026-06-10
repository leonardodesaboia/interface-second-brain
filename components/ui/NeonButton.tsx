"use client";
import { ButtonHTMLAttributes } from "react";

interface NeonButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "solid" | "ghost" | "alert";
}

export default function NeonButton({
  variant = "ghost",
  className = "",
  children,
  ...props
}: NeonButtonProps) {
  const styles = {
    solid:
      "bg-neon text-black hover:shadow-[0_0_20px_rgba(0,255,65,0.6)] font-bold",
    ghost:
      "bg-transparent text-neon border border-[rgba(0,255,65,0.35)] hover:bg-[rgba(0,255,65,0.08)] hover:shadow-[0_0_14px_rgba(0,255,65,0.35)]",
    alert:
      "bg-transparent text-alert border border-[rgba(255,0,0,0.4)] hover:bg-[rgba(255,0,0,0.08)] hover:shadow-[0_0_14px_rgba(255,0,0,0.35)]",
  }[variant];

  return (
    <button
      {...props}
      className={`hud-clip px-4 py-1.5 text-xs uppercase tracking-widest transition-all duration-150 active:scale-95 disabled:opacity-40 disabled:pointer-events-none ${styles} ${className}`}
    >
      {children}
    </button>
  );
}
