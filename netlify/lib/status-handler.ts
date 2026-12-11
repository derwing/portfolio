import type { ChatStatus } from '../../src/shared/chat-contract/types';
import type { CounterStore } from './blob-counter';
import type { AppConfig } from './config';
import { utcDayKey, type KillSwitchFlagReader } from './guard';
import { json, preStreamError } from './http';
import { hashIp } from './ip-hash';
import { isOriginAllowed } from './origin';
import { evaluateLimits } from './rate-limit';

/**
 * Lógica de `GET /api/status` (Req 7.16, 13.7). No incrementa el Global_Cap: solo lo lee.
 * Tiene su propio contador por IP hasheada para no consumir el límite del chat.
 */

/** Límite propio de la consulta de estado: 60 por ventana de 5 minutos por IP. */
export const STATUS_RATE_MAX = 60;
export const STATUS_RATE_WINDOW_MS = 300_000;

export type StatusConfig = Pick<AppConfig, 'chatEnabled' | 'globalDailyCap' | 'allowedOrigins' | 'allowPreviewOrigins'>;

export interface StatusDeps {
  readonly counters: CounterStore;
  readonly readFlag: KillSwitchFlagReader;
  readonly config: StatusConfig;
  /** Sal secreta de `hashIp` (`CHAT_IP_SALT`). Ausente: falla cerrada con `UNAVAILABLE`. */
  readonly ipSalt: string | undefined;
  readonly now?: () => number;
}

export async function handleStatus(
  request: Request,
  ip: string | null | undefined,
  deps: StatusDeps
): Promise<Response> {
  if (request.method !== 'GET') {
    return preStreamError('METHOD_NOT_ALLOWED', { allow: 'GET' });
  }
  if (
    !isOriginAllowed(
      request.headers.get('origin'),
      request.headers.get('sec-fetch-site'),
      {
        allowedOrigins: deps.config.allowedOrigins,
        allowPreviewOrigins: deps.config.allowPreviewOrigins
      },
      request.url
    )
  ) {
    return preStreamError('FORBIDDEN');
  }
  if (!deps.ipSalt) {
    return preStreamError('UNAVAILABLE');
  }

  const nowMs = (deps.now ?? Date.now)();
  try {
    const ipHash = await hashIp(ip, deps.ipSalt);
    const key = `status/${ipHash}/${Math.floor(nowMs / STATUS_RATE_WINDOW_MS)}`;
    const used = await deps.counters.get('chat-rate', key);
    const limit = evaluateLimits(
      { shortCount: used, dailyCount: 0 },
      { shortMax: STATUS_RATE_MAX, shortWindowMs: STATUS_RATE_WINDOW_MS, dailyMax: Number.MAX_SAFE_INTEGER },
      nowMs
    );
    if (!limit.allowed) {
      return preStreamError('RATE_LIMIT', { retryAfterSeconds: limit.retryAfterSeconds });
    }
    await deps.counters.increment('chat-rate', key);

    let enabled = deps.config.chatEnabled;
    if (enabled) {
      const flag = await deps.readFlag();
      enabled = !(flag !== null && flag.trim().toLowerCase() === 'off');
    }
    const quota = await deps.counters.get('chat-quota', utcDayKey(nowMs));
    const body: ChatStatus = { enabled, capReached: quota >= deps.config.globalDailyCap };
    return json(body);
  } catch {
    // Fallo de Blobs: falla cerrada, sin detalles del proveedor.
    return preStreamError('UNAVAILABLE');
  }
}
