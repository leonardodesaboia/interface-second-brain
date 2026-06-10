"use client";
import { motion } from "framer-motion";
import type { ChatMessage } from "@/store";

export default function MessageBubble({
  message,
  streaming,
}: {
  message: ChatMessage;
  streaming?: boolean;
}) {
  const isUser = message.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-sm leading-relaxed"
    >
      <span
        className={`mr-2 font-bold ${
          isUser ? "text-text-dim" : "text-neon text-glow"
        }`}
      >
        {isUser ? "[YOU] >" : "[JARVIS] >"}
      </span>
      <span
        className={`whitespace-pre-wrap ${
          isUser ? "text-text-dim" : "text-neon"
        } ${streaming ? "term-cursor" : ""}`}
      >
        {message.content}
      </span>
    </motion.div>
  );
}
