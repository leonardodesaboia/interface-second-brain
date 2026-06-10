import { NextResponse } from "next/server";
import { fetchInstagram } from "@/lib/social";

export async function GET() {
  return NextResponse.json(await fetchInstagram());
}
