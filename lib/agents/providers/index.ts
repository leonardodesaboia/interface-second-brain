import "server-only";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { chatMode } from "@/lib/claude";
import type { AgentProvider, ProviderId, ProviderInfo } from "../types";
import { claudeProvider } from "./claude";
import { codexProvider } from "./codex";

const execAsync = promisify(exec);

export const providers: Record<ProviderId, AgentProvider> = {
  claude: claudeProvider,
  codex: codexProvider,
};

const g = globalThis as unknown as {
  __agentProviderStatus?: { at: number; info: ProviderInfo[] };
};

export async function providerStatus(): Promise<ProviderInfo[]> {
  const cached = g.__agentProviderStatus;
  if (cached && Date.now() - cached.at < 60_000) return cached.info;

  const [claudeOk, codexOk] = await Promise.all([
    chatMode().then((m) => m !== null),
    execAsync("which codex").then(
      () => true,
      () => false
    ),
  ]);

  const info: ProviderInfo[] = [
    { id: "claude", label: "Claude", available: claudeOk },
    { id: "codex", label: "Codex", available: codexOk },
  ];
  g.__agentProviderStatus = { at: Date.now(), info };
  return info;
}
