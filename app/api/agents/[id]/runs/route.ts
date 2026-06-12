import { NextRequest, NextResponse } from "next/server";
import { getAgent, listRuns } from "@/lib/agents/store";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const agent = await getAgent(id);
  if (!agent) {
    return NextResponse.json({ error: "Agente não encontrado" }, { status: 404 });
  }
  return NextResponse.json({ runs: await listRuns(id) });
}
