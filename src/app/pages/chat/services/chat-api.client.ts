import { Injectable, InjectionToken, inject } from '@angular/core';
import {
  SseParser,
  type ChatRequest,
  type ChatStatus,
  type FeedbackVote,
  type StreamEvent
} from '../../../../shared/chat-contract';
import type { ChatErrorView } from '../models/chat-view.models';
import { interruptedError, mapHttpError, networkError } from '../utils/error-mapper';

/** `fetch` inyectable para poder sustituirlo en los tests. */
export const CHAT_FETCH = new InjectionToken<typeof fetch>('CHAT_FETCH', {
  providedIn: 'root',
  factory: () => (input, init) => globalThis.fetch(input, init)
});

/** Error del stream o previo a él, ya mapeado a la vista. */
export class ChatApiError extends Error {
  constructor(readonly view: ChatErrorView) {
    super(view.kind);
    this.name = 'ChatApiError';
  }
}

const CHAT_URL = '/api/chat';
const STATUS_URL = '/api/status';
const FEEDBACK_URL = '/api/feedback';

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
}

async function readErrorCode(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'error' in body) {
      const code = (body as { error: unknown }).error;
      return typeof code === 'string' ? code : undefined;
    }
  } catch {
    // cuerpo no JSON: se usa solo el status
  }
  return undefined;
}

@Injectable({ providedIn: 'root' })
export class ChatApiClient {
  private readonly fetchFn = inject(CHAT_FETCH);

  /**
   * Emite los eventos del stream. Lanza `ChatApiError` ante errores HTTP previos al stream,
   * fallos de red o cortes sin evento terminal (`done`/`error`). Si `signal` se aborta, termina sin error.
   */
  async *stream(request: ChatRequest, signal: AbortSignal): AsyncGenerator<StreamEvent> {
    let response: Response;
    try {
      response = await this.fetchFn(CHAT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(request),
        signal
      });
    } catch (error) {
      if (isAbort(error) || signal.aborted) {
        return;
      }
      throw new ChatApiError(networkError());
    }

    if (!response.ok) {
      const code = await readErrorCode(response);
      const retryAfter = parseRetryAfter(response.headers.get('Retry-After'));
      throw new ChatApiError(mapHttpError(response.status, code, retryAfter));
    }
    if (!response.body) {
      throw new ChatApiError(interruptedError());
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    let terminal = false;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        for (const event of parser.push(decoder.decode(value, { stream: true }))) {
          yield event;
          if (event.type === 'done' || event.type === 'error') {
            terminal = true;
            return;
          }
        }
      }
      for (const event of parser.push(decoder.decode())) {
        yield event;
        if (event.type === 'done' || event.type === 'error') {
          terminal = true;
          return;
        }
      }
    } catch (error) {
      if (isAbort(error) || signal.aborted) {
        return;
      }
      throw new ChatApiError(interruptedError());
    } finally {
      if (!terminal) {
        void reader.cancel().catch(() => undefined);
      }
    }
    if (!signal.aborted) {
      throw new ChatApiError(interruptedError());
    }
  }

  /** Estado del chat; `null` si falla la red o la respuesta no es 200 válida. */
  async status(signal?: AbortSignal): Promise<ChatStatus | null> {
    try {
      const response = await this.fetchFn(STATUS_URL, { method: 'GET', signal });
      if (response.status !== 200) {
        return null;
      }
      const body: unknown = await response.json();
      if (typeof body === 'object' && body !== null) {
        const { enabled, capReached } = body as Record<string, unknown>;
        if (typeof enabled === 'boolean' && typeof capReached === 'boolean') {
          return { enabled, capReached };
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /** Envía el voto; devuelve `true` si el servidor respondió 2xx. */
  async feedback(vote: FeedbackVote): Promise<boolean> {
    try {
      const response = await this.fetchFn(FEEDBACK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote })
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
