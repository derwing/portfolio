import { getStore } from '@netlify/blobs';
import type { PreStreamErrorCode } from '../../src/shared/chat-contract/types';
import type { AppConfig } from './config';
import { storePrefixForContext, type CounterStore } from './blob-counter';
import { hashIp } from './ip-hash';
import { DAY_MS, evaluateLimits } from './rate-limit';

/**
 * Guard de la petición (design: pipeline pasos 5 a 7). Orquesta Kill_Switch, límites por IP y
 * Global_Cap. Falla cerrada: cualquier error de Blobs produce `UNAVAILABLE`.
 */

/** Tiempo de vida en memoria de la lectura del flag del Kill_Switch (design D3). */
export const KILL_SWITCH_CACHE_MS = 30_000;
/** Fracción del Global_Cap a partir de la cual se avisa. */
export const CAP_WARN_RATIO = 0.8;

/** `true` si `count >= ceil(0.8 * cap)`. */
export function shouldWarnCap(count: number, cap: number): boolean {
  return count >= Math.ceil(CAP_WARN_RATIO * cap);
}

/** Valor crudo del flag `chat-flags/kill-switch` (`'on'`, `'off'` o `null` si no existe). Lanza si Blobs falla. */
export type KillSwitchFlagReader = () => Promise<string | null>;

export type GuardDecision =
  | {
      readonly allowed: true;
      /** Solicitudes diarias que le quedan a la IP tras aceptar esta. */
      readonly remaining: number;
      /** `true` solo en la solicitud que cruza el umbral del 80 % del Global_Cap (una vez por día). */
      readonly capWarning: boolean;
      /** Uso del Global_Cap tras aceptar esta solicitud (para el log estructurado). */
      readonly capUsage: { readonly count: number; readonly cap: number };
    }
  | {
      readonly allowed: false;
      readonly error: Extract<PreStreamErrorCode, 'RATE_LIMIT' | 'CHAT_DISABLED' | 'CAP_REACHED' | 'UNAVAILABLE'>;
      readonly status: 429 | 503;
      readonly retryAfterSeconds?: number;
    };

export type GuardConfig = Pick<
  AppConfig,
  'chatEnabled' | 'rateShortMax' | 'rateShortWindowSeconds' | 'rateDailyMax' | 'globalDailyCap'
>;

export interface GuardDeps {
  readonly counters: CounterStore;
  readonly readFlag: KillSwitchFlagReader;
  readonly config: GuardConfig;
  /** Sal secreta de `hashIp` (`CHAT_IP_SALT`). */
  readonly ipSalt: string;
  /** Reloj en ms desde la época Unix. */
  readonly now?: () => number;
}

export interface Guard {
  check(ip: string | null | undefined): Promise<GuardDecision>;
}

/** `yyyymmdd` en UTC. */
export function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, '');
}

function secondsUntilNextUtcDay(nowMs: number): number {
  return Math.max(1, Math.ceil(((Math.floor(nowMs / DAY_MS) + 1) * DAY_MS - nowMs) / 1000));
}

/** Lector de producción: `chat-flags/kill-switch` con consistencia fuerte y prefijo por contexto de deploy. */
export function createBlobFlagReader(deployContext?: string): KillSwitchFlagReader {
  return async () => {
    const store = getStore({ name: `${storePrefixForContext(deployContext)}chat-flags`, consistency: 'strong' });
    return store.get('kill-switch', { type: 'text', consistency: 'strong' });
  };
}

const UNAVAILABLE: GuardDecision = { allowed: false, error: 'UNAVAILABLE', status: 503 };

export function createGuard(deps: GuardDeps): Guard {
  const now = deps.now ?? Date.now;
  const { counters, config } = deps;
  let flagCache: { readonly off: boolean; readonly expiresAt: number } | null = null;

  async function isFlagOff(nowMs: number): Promise<boolean> {
    if (flagCache && nowMs < flagCache.expiresAt) {
      return flagCache.off;
    }
    const raw = await deps.readFlag();
    const off = raw !== null && raw.trim().toLowerCase() === 'off';
    flagCache = { off, expiresAt: nowMs + KILL_SWITCH_CACHE_MS };
    return off;
  }

  return {
    async check(ip) {
      const nowMs = now();
      try {
        if (!config.chatEnabled) {
          return { allowed: false, error: 'CHAT_DISABLED', status: 503 };
        }
        if (await isFlagOff(nowMs)) {
          return { allowed: false, error: 'CHAT_DISABLED', status: 503 };
        }

        const day = utcDayKey(nowMs);
        const windowMs = config.rateShortWindowSeconds * 1000;
        const ipHash = await hashIp(ip, deps.ipSalt);
        const shortKey = `s/${ipHash}/${Math.floor(nowMs / windowMs)}`;
        const dailyKey = `d/${ipHash}/${day}`;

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
          return { allowed: false, error: 'RATE_LIMIT', status: 429, retryAfterSeconds: limit.retryAfterSeconds };
        }

        const cap = config.globalDailyCap;
        const capReached: GuardDecision = {
          allowed: false,
          error: 'CAP_REACHED',
          status: 503,
          retryAfterSeconds: secondsUntilNextUtcDay(nowMs)
        };
        if ((await counters.get('chat-quota', day)) >= cap) {
          return capReached;
        }
        // La reserva del cap va antes de contar a la IP: nunca se aceptan más de `cap` al día.
        const capCount = await counters.increment('chat-quota', day);
        if (capCount > cap) {
          return capReached;
        }
        await counters.increment('chat-rate', shortKey);
        await counters.increment('chat-rate', dailyKey);

        return {
          allowed: true,
          remaining: limit.remainingDaily,
          // Solo la solicitud que cruza el umbral avisa: una vez por día, también entre instancias.
          capWarning: shouldWarnCap(capCount, cap) && !shouldWarnCap(capCount - 1, cap),
          capUsage: { count: capCount, cap }
        };
      } catch {
        // CounterUnavailableError u otro fallo de Blobs: falla cerrada, sin detalles del proveedor.
        return UNAVAILABLE;
      }
    }
  };
}
