import "server-only";
import type { AgentRun } from "./types";
import { subscribeRun } from "./runner";

/**
 * Resposta SSE no formato do /api/chat (data: {"text": ...}).
 * Conecta no stream da run a partir de `fromChar`; se a run já terminou,
 * envia o output do disco de uma vez.
 */
export function runEventStream(
  run: AgentRun,
  fromChar = 0
): Response {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));

      send({ runId: run.id, status: run.status });

      const onEnd = (finished: AgentRun) => {
        if (finished.error) send({ error: finished.error });
        send({ done: true, status: finished.status });
        controller.close();
      };

      unsubscribe = subscribeRun(
        run.id,
        fromChar,
        (chunk) => send({ text: chunk }),
        onEnd
      );

      if (!unsubscribe) {
        // run já finalizada — manda o que está em disco
        const backlog = run.output.slice(fromChar);
        if (backlog) send({ text: backlog });
        onEnd(run);
      }
    },
    cancel() {
      unsubscribe?.();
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
