"use client";

export default function PingIndicator({
  on,
  label,
}: {
  on: boolean;
  label?: string;
}) {
  const color = on ? "#00ff41" : "#ff0000";
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider">
      <span className="relative flex h-2 w-2">
        {on && (
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
            style={{ background: color }}
          />
        )}
        <span
          className="relative inline-flex h-2 w-2 rounded-full"
          style={{ background: color }}
        />
      </span>
      {label && <span style={{ color: on ? "#4a9e5c" : "#ff0000" }}>{label}</span>}
    </span>
  );
}
