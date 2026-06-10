"use client";

export default function GlitchText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={`glitch text-glow ${className}`} data-text={text}>
      {text}
    </span>
  );
}
