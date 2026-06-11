import { NextRequest, NextResponse } from "next/server";
import {
  listContentCards,
  updateContentCard,
  createContentCard,
  CONTENT_STATUSES,
  type ContentStatus,
} from "@/lib/content";

function validStatus(v: unknown): v is ContentStatus {
  return typeof v === "string" && (CONTENT_STATUSES as readonly string[]).includes(v);
}

export async function GET() {
  return NextResponse.json({ cards: await listContentCards() });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.title?.trim() || !validStatus(body.status)) {
    return NextResponse.json(
      { error: "Esperado { title, status, platform? }" },
      { status: 400 }
    );
  }
  const path = await createContentCard(
    body.title.trim(),
    body.status,
    typeof body.platform === "string" && body.platform ? body.platform : undefined
  );
  return NextResponse.json({ ok: true, path }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.path || (!validStatus(body.status) && body.permalink === undefined)) {
    return NextResponse.json(
      { error: "Esperado { path, status? , permalink? }" },
      { status: 400 }
    );
  }
  const ok = await updateContentCard(body.path, {
    status: validStatus(body.status) ? body.status : undefined,
    permalink: body.permalink,
  });
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
