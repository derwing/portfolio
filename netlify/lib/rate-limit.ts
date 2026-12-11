/**
 * Decisión pura de límites por IP (Req 7.4, 7.5, 7.9). No accede a Blobs.
 * Ventanas fijas: la corta se alinea a múltiplos de `shortWindowMs` desde la época Unix
 * y la diaria al día UTC (misma clave `yyyymmdd` que usan los contadores).
 */
export interface LimitConfig {
  /** Solicitudes máximas por ventana corta (por defecto 15). */
  readonly shortMax: number;
  /** Duración de la ventana corta en ms (por defecto 5 min = 300 000). */
  readonly shortWindowMs: number;
  /** Solicitudes máximas por día UTC (por defecto 60). */
  readonly dailyMax: number;
}

/** Solicitudes ya aceptadas en la ventana corta y el día actuales, sin contar la actual. */
export interface LimitState {
  readonly shortCount: number;
  readonly dailyCount: number;
}

export type LimitDecision =
  | { readonly allowed: true; readonly remainingDaily: number }
  | { readonly allowed: false; readonly scope: 'short' | 'daily'; readonly retryAfterSeconds: number };

export const DAY_MS = 86_400_000;

function secondsUntilWindowEnd(nowMs: number, windowMs: number): number {
  const windowEnd = (Math.floor(nowMs / windowMs) + 1) * windowMs;
  // Siempre >= 1 y <= duración de la ventana en segundos.
  return Math.max(1, Math.ceil((windowEnd - nowMs) / 1000));
}

/**
 * Acepta si ambos contadores están por debajo de su máximo. Si ambos superan el máximo
 * gana el límite diario, que es el que más tarda en liberarse.
 * `remainingDaily` es lo que queda del día tras aceptar esta solicitud.
 */
export function evaluateLimits(state: LimitState, cfg: LimitConfig, nowMs: number): LimitDecision {
  if (state.dailyCount >= cfg.dailyMax) {
    return { allowed: false, scope: 'daily', retryAfterSeconds: secondsUntilWindowEnd(nowMs, DAY_MS) };
  }
  if (state.shortCount >= cfg.shortMax) {
    return { allowed: false, scope: 'short', retryAfterSeconds: secondsUntilWindowEnd(nowMs, cfg.shortWindowMs) };
  }
  return { allowed: true, remainingDaily: Math.max(0, cfg.dailyMax - state.dailyCount - 1) };
}
