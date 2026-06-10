"use client";
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import GlitchText from "@/components/ui/GlitchText";
import VoiceWaveform from "./VoiceWaveform";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";
import { useChat } from "@/hooks/useChat";
import { useVoiceOutput } from "@/hooks/useVoiceOutput";
import { useJarvisStore } from "@/store";

/** Comandos de voz/texto mapeados para navegação. Retorna true se tratou. */
function useNavCommands() {
  const router = useRouter();
  return useCallback(
    (text: string): boolean => {
      const t = text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .trim();
      if (/^(abrir |ir para )?(o )?grafo$/.test(t)) {
        router.push("/graph");
        return true;
      }
      if (/^(abrir |ir para )?(o )?dashboard$/.test(t)) {
        router.push("/dashboard");
        return true;
      }
      if (/^novo post$/.test(t)) {
        router.push("/editor/novo?template=post");
        return true;
      }
      const busca = t.match(/^buscar (.+)$/);
      if (busca) {
        router.push(`/explorer?q=${encodeURIComponent(busca[1])}`);
        return true;
      }
      return false;
    },
    [router]
  );
}

export default function ChatPanel() {
  const { speak } = useVoiceOutput();
  const { speaking, voiceEnabled, toggleVoice } = useJarvisStore();
  const { messages, send, processing, error } = useChat({
    onAssistantDone: (text) => speak(text),
  });
  const handleCommand = useNavCommands();

  const onSend = (text: string) => {
    if (handleCommand(text)) return;
    send(text);
  };

  return (
    <div className="-m-6 flex h-[calc(100%+3rem)] flex-col">
      <header className="flex items-center justify-between border-b border-[rgba(0,255,65,0.2)] bg-black/70 px-5 py-3">
        <div>
          <h1 className="text-lg font-bold tracking-[0.2em]">
            <GlitchText text="JARVIS" />
          </h1>
          <p className="text-[10px] uppercase tracking-[0.25em] text-text-dim">
            interface neural // claude
          </p>
        </div>
        <div className="flex items-center gap-4">
          <VoiceWaveform active={speaking} />
          <button
            onClick={toggleVoice}
            className={`border px-3 py-1.5 text-[10px] uppercase tracking-widest transition-all ${
              voiceEnabled
                ? "border-neon text-neon box-glow"
                : "border-[rgba(0,255,65,0.2)] text-text-dim"
            }`}
          >
            voz {voiceEnabled ? "on" : "off"}
          </button>
        </div>
      </header>

      <MessageList messages={messages} processing={processing} />

      {error && (
        <p className="border-t border-[rgba(255,0,0,0.3)] bg-[rgba(255,0,0,0.06)] px-5 py-2 text-xs text-alert">
          ✗ {error}
        </p>
      )}

      <ChatInput onSend={onSend} disabled={processing} />
    </div>
  );
}
