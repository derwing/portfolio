import { encodeEvent, type StreamEvent } from '../shared/chat-contract';

const encoder = new TextEncoder();

/** Serializa los eventos a bytes UTF-8 tal como los enviaría el servidor. */
export function encodeEventsToBytes(events: readonly StreamEvent[]): Uint8Array {
  return encoder.encode(events.map(encodeEvent).join(''));
}

/** Parte los bytes en posiciones arbitrarias (pueden caer dentro de un carácter multibyte; los cortes repetidos dan chunks vacíos). */
export function splitBytes(bytes: Uint8Array, rawCuts: readonly number[]): Uint8Array[] {
  const points = rawCuts.map((c) => c % (bytes.length + 1)).sort((a, b) => a - b);
  const chunks: Uint8Array[] = [];
  let prev = 0;
  for (const p of points) {
    chunks.push(bytes.slice(prev, p));
    prev = p;
  }
  chunks.push(bytes.slice(prev));
  return chunks;
}

/** Respuesta SSE 200 que entrega los chunks indicados y luego cierra el stream. */
export function sseResponse(chunks: readonly (Uint8Array | string)[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      }
      controller.close();
    }
  });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

export function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers }
  });
}

export interface OpenStream {
  readonly fetch: typeof fetch;
  /** Entrega texto al lector sin cerrar el stream. */
  push(text: string): void;
  close(): void;
  readonly signals: AbortSignal[];
}

/**
 * `fetch` simulado cuyo stream queda abierto hasta `close()`. Al abortar la señal el stream falla con
 * `AbortError`, igual que el `fetch` real.
 */
export function openStreamFetch(): OpenStream {
  const signals: AbortSignal[] = [];
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const fake: typeof fetch = async (_input, init) => {
    const signal = init?.signal ?? undefined;
    if (signal) {
      signals.push(signal);
    }
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
        signal?.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')));
      }
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
  return {
    fetch: fake,
    signals,
    push: (text) => controller.enqueue(encoder.encode(text)),
    close: () => controller.close()
  };
}

/** Espera (con tope) a que se cumpla la condición; deja correr microtareas y temporizadores. */
export async function waitUntil(condition: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('waitUntil: tiempo agotado');
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
