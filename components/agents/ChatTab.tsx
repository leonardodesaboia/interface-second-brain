"use client";
import { useEffect, useRef, useState } from "react";
import NeonButton from "@/components/ui/NeonButton";
import { AgentView } from "./types";
import { readSseStream } from "./sse";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

export default function ChatTab({ agent }: { agent: AgentView }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  const send = async () => {
    const message = input.trim();
    if (!message || processing) return;
    setInput("");
    setError(null);
    setProcessing(true);
    const history = messages;
    setMessages((m) => [
      ...m,
      { role: "user", content: message },
      { role: "assistant", content: "" },
    ]);

    try {
      const res = await fetch(`/api/agents/${agent.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Erro ${res.status}`);
      }
      let full = "";
      await readSseStream(res, (ev) => {
        if (ev.text) {
          full += ev.text;
          setMessages((m) => {
            const copy = [...m];
            copy[copy.length - 1] = { role: "assistant", content: full };
            return copy;
          });
        }
        if (ev.error) throw new Error(ev.error);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no chat");
      setMessages((m) => (m[m.length - 1]?.content === "" ? m.slice(0, -1) : m));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-xs text-text-dim">
            Conversa com {agent.icon} {agent.name} — o prompt padrão do agente é
            aplicado automaticamente.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[85%] whitespace-pre-wrap border px-3 py-2 text-sm ${
              m.role === "user"
                ? "ml-auto border-[rgba(0,255,65,0.35)] bg-[rgba(0,255,65,0.06)]"
                : "border-[rgba(0,255,65,0.15)] bg-black/40"
            }`}
          >
            {m.content || (processing && i === messages.length - 1 ? "…" : "")}
          </div>
        ))}
      </div>
      {error && (
        <p className="border-t border-[rgba(255,0,0,0.3)] bg-[rgba(255,0,0,0.06)] px-4 py-2 text-xs text-alert">
          ✗ {error}
        </p>
      )}
      <div className="flex gap-2 border-t border-[rgba(0,255,65,0.2)] p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={`Mensagem para ${agent.name}…`}
          disabled={processing}
          className="flex-1 border border-[rgba(0,255,65,0.25)] bg-black/60 px-3 py-2 text-sm outline-none placeholder:text-text-dim focus:border-neon"
        />
        <NeonButton variant="solid" onClick={send} disabled={processing || !input.trim()}>
          {processing ? "…" : "enviar"}
        </NeonButton>
      </div>
    </div>
  );
}
