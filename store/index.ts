"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface Health {
  vault: boolean;
  claude: boolean;
  instagram: boolean;
  tiktok: boolean;
  elevenlabs: boolean;
}

interface JarvisState {
  booted: boolean;
  setBooted: (v: boolean) => void;
  voiceEnabled: boolean;
  toggleVoice: () => void;
  speaking: boolean;
  setSpeaking: (v: boolean) => void;
  listening: boolean;
  setListening: (v: boolean) => void;
  health: Health | null;
  setHealth: (h: Health) => void;
  chatHistory: ChatMessage[];
  setChatHistory: (
    h: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])
  ) => void;
}

export const useJarvisStore = create<JarvisState>()(
  persist(
    (set) => ({
      booted: false,
      setBooted: (v) => set({ booted: v }),
      voiceEnabled: false,
      toggleVoice: () => set((s) => ({ voiceEnabled: !s.voiceEnabled })),
      speaking: false,
      setSpeaking: (v) => set({ speaking: v }),
      listening: false,
      setListening: (v) => set({ listening: v }),
      health: null,
      setHealth: (h) => set({ health: h }),
      chatHistory: [],
      setChatHistory: (h) =>
        set((s) => ({
          chatHistory: typeof h === "function" ? h(s.chatHistory) : h,
        })),
    }),
    {
      name: "jarvis-session",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({
        booted: s.booted,
        voiceEnabled: s.voiceEnabled,
        chatHistory: s.chatHistory,
      }),
    }
  )
);
