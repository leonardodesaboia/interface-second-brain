import { NextRequest, NextResponse } from "next/server";
import { searchVault, allTags } from "@/lib/vault";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  if (req.nextUrl.searchParams.get("tags") === "1") {
    return NextResponse.json({ tags: await allTags() });
  }
  if (!q.trim()) return NextResponse.json({ results: [] });
  const results = await searchVault(q);
  return NextResponse.json({ results });
}
