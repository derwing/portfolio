import { getStore } from '@netlify/blobs';

/**
 * Contadores sobre Netlify Blobs con compare-and-swap (CAS) por ETag.
 *
 * Estrategia (design D2, spike S4):
 * 1. Lectura fuerte con `getWithMetadata`.
 * 2. Si devuelve `null`, `set` con `onlyIfNew`; si no, `set` con `onlyIfMatch: etag`.
 * 3. `modified: false` (o un 404 de `onlyIfMatch` sobre una clave borrada entre la
 *    lectura y la escritura) es un conflicto reintentable, con espera aleatoria.
 * 4. Al agotar los reintentos, o ante cualquier otro error de Blobs, se lanza
 *    `CounterUnavailableError`, que el guard traduce a 503 `UNAVAILABLE` (falla cerrada).
 *
 * Reintentos: el design decía 4, pero el spike S4 vio hasta 5 reintentos por petición con
 * 10 incrementos concurrentes sobre una clave. El valor por defecto sube a 6.
 *
 * Plan B (NO implementado): si en un deploy preview el CAS pierde actualizaciones (el
 * contador final difiere de los éxitos), sustituir esta implementación por otra que cumpla
 * `CounterStore` escribiendo una clave única por petición (`<contador>/<ventana>/<id>`) y
 * contando con `list({ prefix })`, con limpieza por fecha. El guard no cambia, porque solo
 * depende de `CounterStore`.
 */

/** Reintentos tras el primer intento. Ver el comentario sobre el cambio de 4 a 6. */
export const COUNTER_MAX_RETRIES = 6;
/** Espera aleatoria entre reintentos, en milisegundos. */
export const COUNTER_RETRY_MIN_MS = 10;
export const COUNTER_RETRY_MAX_MS = 60;

/** Tiendas lógicas (el prefijo de contexto de deploy se añade al abrirlas). */
export type CounterStoreName = 'chat-rate' | 'chat-quota' | 'chat-metrics';

/** Contrato que usa el guard. Cualquier estrategia (CAS, plan B) debe cumplirlo. */
export interface CounterStore {
  /** Lectura fuerte. Devuelve 0 si la clave no existe. Lanza `CounterUnavailableError` si Blobs falla. */
  get(store: CounterStoreName, key: string): Promise<number>;
  /** Incrementa en 1 y devuelve el valor nuevo. Lanza `CounterUnavailableError` si no puede garantizarlo. */
  increment(store: CounterStoreName, key: string): Promise<number>;
}

/** Error controlado: el contador no es fiable ahora mismo. Nunca incluye detalles del proveedor. */
export class CounterUnavailableError extends Error {
  constructor(message = 'COUNTER_UNAVAILABLE') {
    super(message);
    this.name = 'CounterUnavailableError';
  }
}

/** Subconjunto de `Store` de `@netlify/blobs` que usa este módulo (permite un doble en pruebas). */
export interface BlobStoreLike {
  getWithMetadata(
    key: string,
    options: { type: 'json'; consistency: 'strong' }
  ): Promise<{ data: unknown; etag?: string } | null>;
  set(
    key: string,
    value: string,
    options: { onlyIfNew: true } | { onlyIfMatch: string }
  ): Promise<{ modified: boolean; etag?: string }>;
}

export interface BlobCounterOptions {
  /** `context.deploy.context` de Netlify (`production`, `deploy-preview`, `branch-deploy`...). */
  readonly deployContext?: string;
  readonly maxRetries?: number;
  /** Abre una tienda por nombre completo. Por defecto, `getStore` con consistencia fuerte. */
  readonly openStore?: (name: string) => BlobStoreLike;
  readonly sleep?: (ms: number) => Promise<void>;
  /** Devuelve un número en [0, 1). */
  readonly random?: () => number;
}

/** `''` en producción (o sin contexto) y `${contexto}-` en el resto, porque las tiendas se comparten entre deploys. */
export function storePrefixForContext(deployContext: string | undefined): string {
  const ctx = (deployContext ?? '').trim().toLowerCase();
  if (ctx === '' || ctx === 'production') {
    return '';
  }
  return `${ctx.replace(/[^a-z0-9-]/g, '-')}-`;
}

const defaultOpenStore = (name: string): BlobStoreLike =>
  getStore({ name, consistency: 'strong' }) as unknown as BlobStoreLike;

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** El 404 de `onlyIfMatch` sobre una clave borrada llega como `BlobsInternalError` con `status` 404. */
function isNotFoundConflict(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const e = error as { name?: unknown; status?: unknown };
  return e.name === 'BlobsInternalError' && e.status === 404;
}

type CounterRecord = Record<string, unknown> & { count: number };

function parseRecord(data: unknown): CounterRecord {
  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    const count = (data as { count?: unknown }).count;
    if (typeof count === 'number' && Number.isSafeInteger(count) && count >= 0) {
      return data as CounterRecord;
    }
  }
  throw new CounterUnavailableError('COUNTER_CORRUPT');
}

export function createBlobCounterStore(options: BlobCounterOptions = {}): CounterStore {
  const prefix = storePrefixForContext(options.deployContext);
  const maxRetries = Math.max(0, Math.floor(options.maxRetries ?? COUNTER_MAX_RETRIES));
  const open = options.openStore ?? defaultOpenStore;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;
  const openNamed = (name: CounterStoreName): BlobStoreLike => open(`${prefix}${name}`);

  async function read(blobs: BlobStoreLike, key: string) {
    return blobs.getWithMetadata(key, { type: 'json', consistency: 'strong' });
  }

  return {
    async get(name, key) {
      try {
        const current = await read(openNamed(name), key);
        return current === null ? 0 : parseRecord(current.data).count;
      } catch (error) {
        throw error instanceof CounterUnavailableError ? error : new CounterUnavailableError();
      }
    },

    async increment(name, key) {
      try {
        const blobs = openNamed(name);
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          if (attempt > 0) {
            await sleep(
              COUNTER_RETRY_MIN_MS + Math.floor(random() * (COUNTER_RETRY_MAX_MS - COUNTER_RETRY_MIN_MS + 1))
            );
          }
          const current = await read(blobs, key);
          const record = current === null ? { count: 0 } : parseRecord(current.data);
          const next: CounterRecord = { ...record, count: record.count + 1 };
          const condition =
            current === null
              ? ({ onlyIfNew: true } as const)
              : current.etag
                ? ({ onlyIfMatch: current.etag } as const)
                : null;
          if (condition === null) {
            // Sin ETag no hay CAS posible: no se arriesga una escritura ciega.
            throw new CounterUnavailableError('COUNTER_NO_ETAG');
          }
          try {
            const result = await blobs.set(key, JSON.stringify(next), condition);
            if (result.modified) {
              return next.count;
            }
          } catch (error) {
            if (!('onlyIfMatch' in condition) || !isNotFoundConflict(error)) {
              throw error;
            }
            // Clave borrada entre la lectura y la escritura: conflicto reintentable.
          }
        }
        throw new CounterUnavailableError('COUNTER_RETRIES_EXHAUSTED');
      } catch (error) {
        throw error instanceof CounterUnavailableError ? error : new CounterUnavailableError();
      }
    }
  };
}
