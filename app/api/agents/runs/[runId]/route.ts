import { NextRequest, NextResponse } from "next/server";
import { readRun } from "@/lib/agents/store";
import { cancelRun, getActiveRun } from "@/lib/agents/runner";
import { runEventStream } from "@/lib/agents/sse";

export const maxDuration = 600;

export async function GET(req: NextRequest, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const run = getActiveRun(runId) ?? (await readRun(runId));
  if (!run) {
    return NextResponse.json({ error: "Run não encontrada" }, { status: 404 });
  }

  // ?stream=1 reconecta no output ao vivo (SSE) a partir de ?from=<char>
  if (req.nextUrl.searchParams.get("stream") === "1") {
    const from = Number(req.nextUrl.searchParams.get("from") ?? "0") || 0;
    return runEventStream(run, from);
  }
  return NextResponse.json({ run });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const ok = await cancelRun(runId);
  if (!ok) {
    return NextResponse.json(
      { error: "Run não encontrada ou já finalizada" },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
