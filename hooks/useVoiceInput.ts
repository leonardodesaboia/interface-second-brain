"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useJarvisStore } from "@/store";

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
}

export function useVoiceInput({
  onTranscript,
  onFinal,
}: {
  onTranscript?: (text: string) => void;
  onFinal?: (text: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const { listening, setListening } = useJarvisStore();
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef("");

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    setSupported(true);

    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += r[0].transcript;
        else interim += r[0].transcript;
      }
      onTranscript?.(finalRef.current + interim);
    };
    rec.onend = () => {
      setListening(false);
      if (finalRef.current.trim()) onFinal?.(finalRef.current.trim());
      finalRef.current = "";
    };
    rec.onerror = () => setListening(false);
    recRef.current = rec;

    return () => {
      rec.onresult = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        /* já parado */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
    } else {
      finalRef.current = "";
      try {
        rec.start();
        setListening(true);
      } catch {
        /* já iniciado */
      }
    }
  }, [listening, setListening]);

  // atalho Ctrl+Space
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === "Space") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggle]);

  return { supported, listening, toggle };
}
