import type { PreStreamError, PreStreamErrorCode, PreStreamStatus } from '../../src/shared/chat-contract/types';

/** Estado HTTP fijo para cada código de error previo al stream (conjunto cerrado). */
export const PRE_STREAM_STATUS: Readonly<Record<PreStreamErrorCode, PreStreamStatus>> = {
  INVALID: 400,
  FORBIDDEN: 403,
  METHOD_NOT_ALLOWED: 405,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMIT: 429,
  CHAT_DISABLED: 503,
  CAP_REACHED: 503,
  UNAVAILABLE: 503
};

/** Cabeceras comunes de toda respuesta JSON de la API. */
export const BASE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
};

export interface JsonOptions {
  readonly status?: number;
  readonly headers?: Readonly<Record<string, string>>;
}

export interface PreStreamErrorOptions {
  /** Segundos hasta el fin de la ventana. Se emite como `Retry-After` (entero >= 1). */
  readonly retryAfterSeconds?: number;
  /** Métodos permitidos, solo para 405 (cabecera `Allow`). */
  readonly allow?: string;
}

/** Respuesta JSON con `no-store` y `nosniff`. */
export function json(body: unknown, options: JsonOptions = {}): Response {
  return new Response(JSON.stringify(body), {
    status: options.status ?? 200,
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      ...options.headers
    }
  });
}

/**
 * Error previo al stream: cuerpo `{ error: <código> }` y nada más
 * (sin mensajes internos, trazas ni detalles del proveedor).
 */
export function preStreamError(code: PreStreamErrorCode, options: PreStreamErrorOptions = {}): Response {
  const body: PreStreamError = { error: code };
  const headers: Record<string, string> = {};
  if (options.retryAfterSeconds !== undefined && Number.isFinite(options.retryAfterSeconds)) {
    headers['Retry-After'] = String(Math.max(1, Math.ceil(options.retryAfterSeconds)));
  }
  if (code === 'METHOD_NOT_ALLOWED' && options.allow) {
    headers['Allow'] = options.allow;
  }
  return json(body, { status: PRE_STREAM_STATUS[code], headers });
}
