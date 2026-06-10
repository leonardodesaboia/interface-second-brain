"use client";
import { useCallback, useRef } from "react";
import { useJarvisStore } from "@/store";

/** TTS: tenta ElevenLabs via /api/tts; fallback para speechSynthesis nativo. */
export function useVoiceOutput() {
  const { voiceEnabled, setSpeaking } = useJarvisStore();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, [setSpeaking]);

  const speakNative = useCallback(
    (text: string) => {
      if (!window.speechSynthesis) return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "pt-BR";
      utter.rate = 1.05;
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    },
    [setSpeaking]
  );

  const speak = useCallback(
    async (text: string) => {
      if (!voiceEnabled || !text.trim()) return;
      stop();
      // limita o tamanho para não estourar custo/latência do TTS
      const clipped = text.slice(0, 1200);
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clipped }),
        });
        if (!res.ok) throw new Error("tts indisponível");
        const blob = await res.blob();
        const audio = new Audio(URL.createObjectURL(blob));
        audioRef.current = audio;
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => setSpeaking(false);
        setSpeaking(true);
        await audio.play();
      } catch {
        speakNative(clipped);
      }
    },
    [voiceEnabled, stop, speakNative, setSpeaking]
  );

  return { speak, stop };
}
