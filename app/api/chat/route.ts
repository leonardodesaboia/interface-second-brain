import { NextRequest } from "next/server";
import { streamChat, type ChatTurn } from "@/lib/claude";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.message !== "string") {
    return Response.json(
      { error: "Body inválido: esperado { message, history? }" },
      { status: 400 }
    );
  }
  const history: ChatTurn[] = Array.isArray(body.history) ? body.history : [];

  let anthropicStream;
  try {
    anthropicStream = await streamChat(body.message, history);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Falha ao iniciar o chat" },
      { status: 500 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      try {
        for await (const event of anthropicStream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            send({ text: event.delta.text });
          }
        }
        send({ done: true });
      } catch (e) {
        send({ error: e instanceof Error ? e.message : "Erro no streaming" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
