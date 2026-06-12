import { NextRequest, NextResponse } from "next/server";
import { getAgent } from "@/lib/agents/store";
import { startRun } from "@/lib/agents/runner";
import { runEventStream } from "@/lib/agents/sse";
import type { ChatTurn } from "@/lib/agents/types";

export const maxDuration = 300;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const agent = await getAgent(id);
  if (!agent) {
    return NextResponse.json({ error: "Agente não encontrado" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body.message !== "string" || !body.message.trim()) {
    return NextResponse.json(
      { error: "Body inválido: esperado { message, history? }" },
      { status: 400 }
    );
  }
  const history: ChatTurn[] = Array.isArray(body.history) ? body.history : [];

  try {
    const run = await startRun(agent, {
      mode: "chat",
      message: body.message,
      history,
    });
    return runEventStream(run);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao iniciar o chat" },
      { status: 400 }
    );
  }
}
