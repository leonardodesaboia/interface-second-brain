import { NextRequest, NextResponse } from "next/server";
import { readPainel, toggleCheckbox, PAINEL_PATH } from "@/lib/painel";
import { readRaw, writeNote } from "@/lib/vault";

export async function GET() {
  const painel = await readPainel();
  if (!painel) {
    return NextResponse.json(
      { error: "Painel de Execucao não encontrado no vault" },
      { status: 404 }
    );
  }
  return NextResponse.json(painel);
}

// POST { line: number } — alterna checkbox e persiste no .md
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.line !== "number") {
    return NextResponse.json(
      { error: "Body inválido: esperado { line: number }" },
      { status: 400 }
    );
  }
  const raw = await readRaw(PAINEL_PATH);
  if (raw === null) {
    return NextResponse.json({ error: "Painel não encontrado" }, { status: 404 });
  }
  const updated = toggleCheckbox(raw, body.line);
  if (updated === null) {
    return NextResponse.json(
      { error: "Linha não contém checkbox" },
      { status: 400 }
    );
  }
  await writeNote(PAINEL_PATH, updated);
  return NextResponse.json({ ok: true });
}
