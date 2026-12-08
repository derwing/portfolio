import { DAY_MS } from './rate-limit';

/**
 * Selección de entradas vencidas (Req 12.6). Puro: no toca Blobs.
 * La antigüedad sale de la clave:
 * - un segmento `yyyymmdd` (muestras `samples/{yyyymmdd}/{uuid}`, cuota `{yyyymmdd}`,
 *   contadores diarios `d/{hash}/{yyyymmdd}`, métricas `{yyyymmdd}/...`), o
 * - una ventana corta `{prefijo}/{hash}/{n}` con `n = floor(ms / (windowSeconds * 1000))`, donde el
 *   prefijo (`s` chat, `fs` feedback, `status` estado) indica la duración de su ventana.
 * Las claves sin fecha reconocible (p. ej. `kill-switch`) nunca se seleccionan.
 */

export interface Retention {
  /** Días de retención. Una entrada vence cuando su antigüedad supera `days` días. */
  readonly days: number;
  /** Duración en segundos de la ventana por prefijo de clave (`s`, `fs`, `status`). */
  readonly windowSecondsByPrefix?: Readonly<Record<string, number>>;
}

/** Inicio (ms, UTC) del día o de la ventana codificados en la clave, o `null` si no hay. */
export function keyTimeMs(key: string, windowSecondsByPrefix?: Readonly<Record<string, number>>): number | null {
  const parts = key.split('/');
  for (const part of parts) {
    const m = /^(\d{4})(\d{2})(\d{2})$/.exec(part);
    if (m) {
      const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const ms = Date.UTC(year, month - 1, day);
      const d = new Date(ms);
      // Rechaza fechas imposibles (p. ej. 20250230) que Date normalizaría.
      return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day ? ms : null;
    }
  }
  const windowSeconds = windowSecondsByPrefix?.[parts[0] ?? ''];
  if (
    parts.length === 3 &&
    windowSeconds &&
    Object.hasOwn(windowSecondsByPrefix ?? {}, parts[0] ?? '') &&
    /^\d+$/.test(parts[2] ?? '')
  ) {
    return Number(parts[2]) * windowSeconds * 1000;
  }
  return null;
}

export function selectExpired(keys: readonly string[], nowMs: number, retention: Retention): string[] {
  const maxAgeMs = retention.days * DAY_MS;
  return keys.filter((key) => {
    const t = keyTimeMs(key, retention.windowSecondsByPrefix);
    return t !== null && nowMs - t > maxAgeMs;
  });
}
