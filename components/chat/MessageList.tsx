"use client";
import { useEffect, useRef } from "react";
import MessageBubble from "./MessageBubble";
import type { ChatMessage } from "@/store";

export default function MessageList({
  messages,
  processing,
}: {
  messages: ChatMessage[];
  processing: boolean;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, processing]);

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
      {messages.length === 0 && (
        <div className="text-xs text-text-dim">
          <p className="text-glow text-neon">[JARVIS] &gt; Sistemas online.</p>
          <p className="mt-2">
            Pergunte qualquer coisa sobre o seu segundo cérebro. Comandos de
            voz: &quot;abrir grafo&quot;, &quot;dashboard&quot;, &quot;novo
            post&quot;, &quot;buscar [termo]&quot;. Atalho do microfone:
            Ctrl+Space.
          </p>
        </div>
      )}
      {messages.map((m, i) => (
        <MessageBubble
          key={i}
          message={m}
          streaming={
            processing && i === messages.length - 1 && m.role === "assistant"
          }
        />
      ))}
      {processing && messages[messages.length - 1]?.content === "" && (
        <p className="animate-pulse text-xs tracking-[0.3em] text-neon-dim">
          PROCESSING...
        </p>
      )}
      <div ref={endRef} />
    </div>
  );
}
