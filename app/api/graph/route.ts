import { NextResponse } from "next/server";
import { buildGraph } from "@/lib/graph";

export async function GET() {
  try {
    const graph = await buildGraph();
    return NextResponse.json(graph);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao montar o grafo" },
      { status: 500 }
    );
  }
}
