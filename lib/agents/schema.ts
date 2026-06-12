import { z } from "zod";

export const agentInputSchema = z.object({
  name: z.string().min(1).max(60),
  icon: z.string().max(8).default("🤖"),
  role: z.string().max(200).default(""),
  provider: z.enum(["claude", "codex"]),
  model: z.string().max(60).optional(),
  mode: z.enum(["chat", "task", "both"]).default("chat"),
  systemPrompt: z.string().max(20000).default(""),
  contextNotes: z.array(z.string().max(300)).max(20).default([]),
  workdir: z.string().max(300).optional(),
  permissions: z.enum(["ler", "editar", "total"]).default("ler"),
  timeoutMin: z.number().int().min(1).max(120).optional(),
});

export const agentPatchSchema = agentInputSchema.partial();
