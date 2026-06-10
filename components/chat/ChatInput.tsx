"use client";
import { useState, KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { useVoiceInput } from "@/hooks/useVoiceInput";

export default function ChatInput({
  onSend,
  disabled,
}: {
  onSend: (text: string) => void;
  disabled: boolean;
}) {
  const [value, setValue] = useState("");

  const { supported, listening, toggle } = useVoiceInput({
    onTranscript: setValue,
    onFinal: (text) => {
      setValue("");
      onSend(text);
    },
  });

  const submit = () => {
    if (!value.trim() || disabled) return;
    onSend(value);
    setValue("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="flex items-end gap-3 border-t border-[rgba(0,255,65,0.2)] bg-black/70 p-4">
      <span className="pb-2 text-sm font-bold text-text-dim">&gt;</span>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder={listening ? "ouvindo..." : "comando ou pergunta... [Enter envia, Shift+Enter quebra linha]"}
        className="max-h-32 min-h-[2.4rem] flex-1 resize-none bg-transparent py-2 text-sm text-neon placeholder:text-text-dim/40 focus:outline-none"
      />
      {supported && (
        <button
          onClick={toggle}
          title="Microfone [Ctrl+Space]"
          className="relative flex h-10 w-10 items-center justify-center border border-[rgba(0,255,65,0.35)] text-neon transition-all hover:bg-[rgba(0,255,65,0.08)]"
        >
          {listening && (
            <motion.span
              className="absolute inset-0 border border-neon"
              animate={{ opacity: [0.8, 0], scale: [1, 1.45] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: "easeOut" }}
            />
          )}
          ◉
        </button>
      )}
      <button
        onClick={submit}
        disabled={disabled || !value.trim()}
        className="h-10 border border-[rgba(0,255,65,0.35)] px-4 text-xs uppercase tracking-widest text-neon transition-all hover:bg-[rgba(0,255,65,0.08)] disabled:opacity-30"
      >
        send
      </button>
    </div>
  );
}
