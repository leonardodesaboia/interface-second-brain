import { NextRequest, NextResponse } from "next/server";
import { deleteAgent, updateAgent } from "@/lib/agents/store";
import { agentPatchSchema } from "@/lib/agents/schema";
import { activeRunByAgent } from "@/lib/agents/runner";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => null);
  const parsed = agentPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Dados inválidos: ${parsed.error.issues[0]?.message}` },
      { status: 400 }
    );
  }
  const agent = await updateAgent(id, parsed.data);
  if (!agent) {
    return NextResponse.json({ error: "Agente não encontrado" }, { status: 404 });
  }
  return NextResponse.json({ agent });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  if (activeRunByAgent(id)) {
    return NextResponse.json(
      { error: "Agente tem run em andamento — cancele antes de remover" },
      { status: 409 }
    );
  }
  const ok = await deleteAgent(id);
  if (!ok) {
    return NextResponse.json({ error: "Agente não encontrado" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
