import { NextResponse } from "next/server";
import { getMetricsHistory } from "@/lib/metrics-history";

export async function GET() {
  return NextResponse.json({ history: await getMetricsHistory() });
}
