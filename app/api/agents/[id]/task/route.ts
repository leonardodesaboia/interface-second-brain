import { NextRequest, NextResponse } from "next/server";
import { getAgent } from "@/lib/agents/store";
import { activeRunByAgent, startRun } from "@/lib/agents/runner";
import { runEventStream } from "@/lib/agents/sse";

export const maxDuration = 600;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const agent = await getAgent(id);
  if (!agent) {
    return NextResponse.json({ error: "Agente não encontrado" }, { status: 404 });
  }
  if (activeRunByAgent(agent.id)) {
    return NextResponse.json(
      { error: "Este agente já tem uma run em andamento" },
      { status: 409 }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body.prompt !== "string" || !body.prompt.trim()) {
    return NextResponse.json(
      { error: "Body inválido: esperado { prompt, workdir? }" },
      { status: 400 }
    );
  }

  try {
    const run = await startRun(agent, {
      mode: "task",
      prompt: body.prompt,
      workdir: typeof body.workdir === "string" ? body.workdir : undefined,
    });
    return runEventStream(run);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao iniciar a task" },
      { status: 400 }
    );
  }
}
