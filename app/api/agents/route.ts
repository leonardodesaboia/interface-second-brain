import { NextRequest, NextResponse } from "next/server";
import { createAgent, listAgents, listRuns } from "@/lib/agents/store";
import { agentInputSchema } from "@/lib/agents/schema";
import { activeRunByAgent } from "@/lib/agents/runner";
import { providerStatus } from "@/lib/agents/providers";

export async function GET() {
  const [agents, providers] = await Promise.all([listAgents(), providerStatus()]);

  const withStatus = await Promise.all(
    agents.map(async (agent) => {
      const activeRun = activeRunByAgent(agent.id);
      const lastRun = activeRun ? null : (await listRuns(agent.id))[0] ?? null;
      return {
        ...agent,
        status: activeRun ? "running" : "idle",
        activeRunId: activeRun?.id ?? null,
        lastRun: lastRun
          ? {
              id: lastRun.id,
              status: lastRun.status,
              mode: lastRun.mode,
              startedAt: lastRun.startedAt,
              finishedAt: lastRun.finishedAt,
            }
          : activeRun
            ? {
                id: activeRun.id,
                status: activeRun.status,
                mode: activeRun.mode,
                startedAt: activeRun.startedAt,
                finishedAt: activeRun.finishedAt,
              }
            : null,
      };
    })
  );

  return NextResponse.json({ agents: withStatus, providers });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = agentInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Dados inválidos: ${parsed.error.issues[0]?.message}` },
      { status: 400 }
    );
  }
  const agent = await createAgent(parsed.data);
  return NextResponse.json({ agent }, { status: 201 });
}
