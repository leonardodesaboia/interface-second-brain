import { NextResponse } from "next/server";
import { listFiles } from "@/lib/vault";

export async function GET() {
  try {
    const files = await listFiles();
    return NextResponse.json({ files });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao ler o vault" },
      { status: 500 }
    );
  }
}
