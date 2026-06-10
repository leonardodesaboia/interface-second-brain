"use client";
import { useEffect, useState } from "react";

interface TypewriterTextProps {
  text: string;
  speed?: number; // ms por caractere
  className?: string;
  cursor?: boolean;
  onDone?: () => void;
}

export default function TypewriterText({
  text,
  speed = 18,
  className = "",
  cursor = false,
  onDone,
}: TypewriterTextProps) {
  const [len, setLen] = useState(0);

  useEffect(() => {
    setLen(0);
    const id = setInterval(() => {
      setLen((l) => {
        if (l >= text.length) {
          clearInterval(id);
          onDone?.();
          return l;
        }
        return l + 1;
      });
    }, speed);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, speed]);

  return (
    <span className={`${cursor && len < text.length ? "term-cursor" : ""} ${className}`}>
      {text.slice(0, len)}
    </span>
  );
}
