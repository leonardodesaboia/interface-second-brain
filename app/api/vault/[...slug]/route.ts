import { NextRequest, NextResponse } from "next/server";
import { readNote, writeNote } from "@/lib/vault";

type Ctx = { params: Promise<{ slug: string[] }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { slug } = await ctx.params;
  const notePath = slug.map(decodeURIComponent).join("/");
  const note = await readNote(notePath);
  if (!note) {
    return NextResponse.json({ error: "Nota não encontrada" }, { status: 404 });
  }
  return NextResponse.json(note);
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { slug } = await ctx.params;
  const notePath = slug.map(decodeURIComponent).join("/");
  const body = await req.json().catch(() => null);
  if (!body || typeof body.content !== "string") {
    return NextResponse.json(
      { error: "Body inválido: esperado { content: string }" },
      { status: 400 }
    );
  }
  try {
    const saved = await writeNote(notePath, body.content);
    return NextResponse.json({ ok: true, path: saved });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao salvar" },
      { status: 400 }
    );
  }
}
