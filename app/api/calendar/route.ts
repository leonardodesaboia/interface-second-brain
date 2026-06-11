import { NextRequest, NextResponse } from "next/server";
import {
  fetchCalendar,
  fetchCalendarRange,
  createCalendarEvent,
} from "@/lib/calendar";

export async function GET(req: NextRequest) {
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  if (from && to) {
    return NextResponse.json(await fetchCalendarRange(from, to));
  }
  return NextResponse.json(await fetchCalendar());
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body?.title?.trim() || !body?.start) {
    return NextResponse.json(
      { ok: false, error: "título e data são obrigatórios" },
      { status: 400 }
    );
  }
  const result = await createCalendarEvent({
    title: body.title.trim(),
    description: body.description,
    location: body.location,
    allDay: !!body.allDay,
    start: body.start,
    end: body.end ?? body.start,
  });
  return NextResponse.json(result, { status: result.ok ? 201 : 502 });
}
