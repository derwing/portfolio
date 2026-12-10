import type { CounterStore } from './blob-counter';
import { utcDayKey } from './guard';

/**
 * Logs estructurados y métricas diarias (Req 12.7, 12.8, 18.1 a 18.3).
 * `buildLogEvent` copia solo una lista cerrada de campos: aunque el contexto traiga texto,
 * IP, hash o API key, nunca llegan al log.
 */

export interface LogContext {
  readonly nowMs: number;
  readonly status: number;
  readonly latencyMs: number;
  readonly model: string;
  readonly messageCount: number;
  readonly tool?: { readonly name: string; readonly accepted: boolean };
  /** Acciones aceptadas y descartadas en la respuesta. */
  readonly toolsAccepted?: number;
  readonly toolsDropped?: number;
  /** Código de error estable (`UPSTREAM`, `RATE_LIMIT`...). */
  readonly errorCode?: string;
  /** Causa interna de un `UNAVAILABLE` (lista cerrada, sin valores): solo va al log, nunca a la respuesta. */
  readonly reason?: UnavailableReason;
  readonly capUsage?: { readonly count: number; readonly cap: number };
}

export type UnavailableReason =
  'missing-gemini-key' | 'missing-ip-salt' | 'knowledge-unavailable' | 'storage-unavailable';

export interface LogEvent {
  readonly ts: string;
  readonly status: number;
  readonly latencyMs: number;
  readonly model: string;
  readonly messageCount: number;
  readonly toolsAccepted: number;
  readonly toolsDropped: number;
  readonly errorCode?: string;
  readonly reason?: UnavailableReason;
  readonly tool?: { readonly name: string; readonly accepted: boolean };
  readonly capUsage?: { readonly count: number; readonly cap: number };
}

export function buildLogEvent(ctx: LogContext): LogEvent {
  const event: {
    -readonly [K in keyof LogEvent]: LogEvent[K];
  } = {
    ts: new Date(ctx.nowMs).toISOString(),
    status: ctx.status,
    latencyMs: Math.max(0, Math.round(ctx.latencyMs)),
    model: ctx.model,
    messageCount: ctx.messageCount,
    toolsAccepted: ctx.toolsAccepted ?? 0,
    toolsDropped: ctx.toolsDropped ?? 0
  };
  if (ctx.errorCode !== undefined) event.errorCode = ctx.errorCode;
  if (ctx.reason !== undefined) event.reason = ctx.reason;
  if (ctx.tool) event.tool = { name: ctx.tool.name, accepted: ctx.tool.accepted };
  if (ctx.capUsage) event.capUsage = { count: ctx.capUsage.count, cap: ctx.capUsage.cap };
  return event;
}

/** Único punto de salida a consola. */
export function logEvent(ctx: LogContext): void {
  console.log(JSON.stringify(buildLogEvent(ctx)));
}

export type MetricName = 'requests' | 'toolsAccepted' | 'toolsDropped' | 'votesUp' | 'votesDown' | `errors.${string}`;

/** Claves de métrica `{yyyymmdd}/{nombre}`: la fecha en la clave permite la retención por `selectExpired`. */
export function metricKey(nowMs: number, name: MetricName): string {
  return `${utcDayKey(nowMs)}/${name}`;
}

/** Métricas derivadas de una petición completada (solo contadores, sin texto ni identificadores). */
export function metricsForRequest(ctx: Pick<LogContext, 'errorCode' | 'toolsAccepted' | 'toolsDropped'>): MetricName[] {
  const names: MetricName[] = ['requests'];
  if (ctx.errorCode) names.push(`errors.${ctx.errorCode.replace(/[^A-Z_]/g, '_')}`);
  if ((ctx.toolsAccepted ?? 0) > 0) names.push('toolsAccepted');
  if ((ctx.toolsDropped ?? 0) > 0) names.push('toolsDropped');
  return names;
}

/**
 * Incrementa métricas diarias en modo mejor esfuerzo: cualquier fallo se traga y nunca afecta
 * a la respuesta. Devuelve `true` si todas se registraron.
 */
export async function recordMetrics(
  counters: CounterStore,
  nowMs: number,
  names: readonly MetricName[]
): Promise<boolean> {
  try {
    for (const name of names) {
      await counters.increment('chat-metrics', metricKey(nowMs, name));
    }
    return true;
  } catch {
    return false;
  }
}
