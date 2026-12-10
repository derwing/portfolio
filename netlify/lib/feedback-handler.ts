import { validateFeedback } from '../../src/shared/chat-contract/validate';
import type { CounterStore } from './blob-counter';
import type { AppConfig } from './config';
import { BASE_HEADERS, preStreamError } from './http';
import { utcDayKey } from './guard';
import { hashIp } from './ip-hash';
import { isOriginAllowed } from './origin';
import { evaluateLimits } from './rate-limit';
import { recordMetrics } from './logging';

/**
 * Lógica de `POST /api/feedback` (Req 7.16, 11.2, 11.3). Inyectable para probarla sin Netlify.
 * Usa los mismos límites por IP hasheada que el chat, en claves propias (`f*`) y sin tocar el Global_Cap.
 */

/** Tope del cuerpo: `{"vote":"down"}` ocupa 15 bytes. */
export const FEEDBACK_MAX_BODY_BYTES = 256;

export type FeedbackConfig = Pick<
  AppConfig,
  'allowedOrigins' | 'allowPreviewOrigins' | 'rateShortMax' | 'rateShortWindowSeconds' | 'rateDailyMax'
>;

export interface FeedbackDeps {
  readonly counters: CounterStore;
  readonly config: FeedbackConfig;
  /** `CHAT_IP_SALT`. Si falta, falla cerrada con 503. */
  readonly ipSalt: string | undefined;
  readonly now?: () => number;
}

export interface FeedbackContext {
  readonly ip?: string | null;
}

class BodyTooLargeError extends Error {}

async function readLimitedText(request: Request, maxBytes: number): Promise<string> {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new BodyTooLargeError();
  }
  if (!request.body) {
    return '';
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createFeedbackHandler(
  deps: FeedbackDeps
): (request: Request, context: FeedbackContext) => Promise<Response> {
  const now = deps.now ?? Date.now;
  const { config, counters } = deps;

  return async (request, context) => {
    if (request.method !== 'POST') {
      return preStreamError('METHOD_NOT_ALLOWED', { allow: 'POST' });
    }
    if (!isOriginAllowed(request.headers.get('origin'), request.headers.get('sec-fetch-site'), config, request.url)) {
      return preStreamError('FORBIDDEN');
    }
    const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (contentType !== 'application/json') {
      return preStreamError('INVALID');
    }

    let text: string;
    try {
      text = await readLimitedText(request, FEEDBACK_MAX_BODY_BYTES);
    } catch (error) {
      return error instanceof BodyTooLargeError ? preStreamError('PAYLOAD_TOO_LARGE') : preStreamError('INVALID');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return preStreamError('INVALID');
    }
    const result = validateFeedback(parsed);
    if (!result.ok) {
      return preStreamError('INVALID');
    }

    if (!deps.ipSalt) {
      return preStreamError('UNAVAILABLE');
    }
    const nowMs = now();
    try {
      const ipHash = await hashIp(context.ip, deps.ipSalt);
      const windowMs = config.rateShortWindowSeconds * 1000;
      const shortKey = `fs/${ipHash}/${Math.floor(nowMs / windowMs)}`;
      const dailyKey = `fd/${ipHash}/${utcDayKey(nowMs)}`;
      const [shortCount, dailyCount] = await Promise.all([
        counters.get('chat-rate', shortKey),
        counters.get('chat-rate', dailyKey)
      ]);
      const limit = evaluateLimits(
        { shortCount, dailyCount },
        { shortMax: config.rateShortMax, shortWindowMs: windowMs, dailyMax: config.rateDailyMax },
        nowMs
      );
      if (!limit.allowed) {
        return preStreamError('RATE_LIMIT', { retryAfterSeconds: limit.retryAfterSeconds });
      }
      await counters.increment('chat-rate', shortKey);
      await counters.increment('chat-rate', dailyKey);
    } catch {
      return preStreamError('UNAVAILABLE');
    }

    // Mejor esfuerzo: un fallo de métricas no afecta al voto ya aceptado.
    await recordMetrics(counters, nowMs, [result.value.vote === 'up' ? 'votesUp' : 'votesDown']);
    return new Response(null, { status: 204, headers: BASE_HEADERS });
  };
}
