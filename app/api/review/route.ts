import { NextResponse } from "next/server";
import { generateWeeklyReview } from "@/lib/review";

export const maxDuration = 300;

export async function POST() {
  try {
    const { path } = await generateWeeklyReview();
    return NextResponse.json({ ok: true, path }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Falha ao gerar review" },
      { status: 500 }
    );
  }
}
