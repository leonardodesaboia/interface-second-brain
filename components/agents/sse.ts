export interface SseEvent {
  runId?: string;
  status?: string;
  text?: string;
  error?: string;
  done?: boolean;
}

/** Lê um stream SSE no formato data: {...}\n\n e chama onEvent por evento. */
export async function readSseStream(
  res: Response,
  onEvent: (ev: SseEvent) => void
): Promise<void> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      if (!block.startsWith("data: ")) continue;
      try {
        onEvent(JSON.parse(block.slice(6)));
      } catch {
        // bloco parcial/malformado — ignora
      }
    }
  }
}
