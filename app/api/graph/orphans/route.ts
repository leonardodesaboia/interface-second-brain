import { NextResponse } from "next/server";
import { orphanNotes } from "@/lib/graph";
import { applyLinks, suggestLinks } from "@/lib/orphans";

export async function GET() {
  try {
    const orphans = await orphanNotes();
    return NextResponse.json({ orphans });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao listar órfãs" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (typeof body?.path !== "string" || !body.path) {
      return NextResponse.json({ error: "Esperado { path }" }, { status: 400 });
    }

    if (body.action === "suggest") {
      return NextResponse.json(await suggestLinks(body.path));
    }
    if (body.action === "apply") {
      if (!Array.isArray(body.links) || body.links.length === 0) {
        return NextResponse.json(
          { error: "Esperado { links: string[] }" },
          { status: 400 }
        );
      }
      const path = await applyLinks(body.path, body.links);
      return NextResponse.json({ ok: true, path });
    }
    return NextResponse.json(
      { error: 'Esperado action "suggest" ou "apply"' },
      { status: 400 }
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha na operação" },
      { status: 500 }
    );
  }
}
