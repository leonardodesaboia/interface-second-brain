"use client";
import { useCallback, useRef, useState } from "react";
import { useJarvisStore } from "@/store";

export function useChat({
  onAssistantDone,
}: {
  onAssistantDone?: (text: string) => void;
} = {}) {
  const { chatHistory, setChatHistory } = useJarvisStore();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (message: string) => {
      const trimmed = message.trim();
      if (!trimmed || processing) return;
      setError(null);
      setProcessing(true);

      const history = useJarvisStore.getState().chatHistory;
      setChatHistory((h) => [
        ...h,
        { role: "user", content: trimmed },
        { role: "assistant", content: "" },
      ]);

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed, history }),
          signal: ctrl.signal,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error ?? `Erro ${res.status}`);
        }

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let full = "";

        const append = (text: string) => {
          full += text;
          setChatHistory((h) => {
            const copy = [...h];
            copy[copy.length - 1] = { role: "assistant", content: full };
            return copy;
          });
        };

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(line.slice(6));
              if (data.text) append(data.text);
              if (data.error) throw new Error(data.error);
            } catch (e) {
              if (e instanceof Error && e.message !== "Unexpected end of JSON input")
                throw e;
            }
          }
        }
        onAssistantDone?.(full);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          const msg = e instanceof Error ? e.message : "Falha no chat";
          setError(msg);
          setChatHistory((h) => {
            const copy = [...h];
            if (copy[copy.length - 1]?.content === "") copy.pop();
            return copy;
          });
        }
      } finally {
        setProcessing(false);
        abortRef.current = null;
      }
    },
    [processing, setChatHistory, onAssistantDone]
  );

  return { messages: chatHistory, send, processing, error };
}
