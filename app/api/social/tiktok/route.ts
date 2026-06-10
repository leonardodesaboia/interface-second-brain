import { NextResponse } from "next/server";
import { fetchTikTok } from "@/lib/social";

export async function GET() {
  return NextResponse.json(await fetchTikTok());
}
