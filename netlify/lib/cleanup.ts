import { storePrefixForContext } from './blob-counter';
import type { AppConfig } from './config';
import { selectExpired } from './retention';
import { STATUS_RATE_WINDOW_MS } from './status-handler';
/**
 * Limpieza programada (Req 7.14, 7.19, 12.6, 12.10). La lógica es inyectable: recibe una
 * función que abre tiendas, así que se prueba sin Netlify Blobs.
 * Decide el borrado solo por la fecha o la ventana contenidas en la clave (`selectExpired`),
 * sin leer valores. El resultado son conteos: nunca se devuelven ni registran claves.
 */
/** Subconjunto de `Store` de `@netlify/blobs` que necesita la limpieza. */
export interface BlobListStore {
  list(options: { paginate: true }): AsyncIterable<{ blobs: readonly { key: string }[] }>;
  delete(key: string): Promise<void>;
}
export interface CleanupStoreResult {
  readonly store: string;
  readonly listed: number;
  readonly deleted: number;
  readonly failed: number;
}
export type CleanupResult =
  | { readonly ran: false; readonly reason: 'not-production' }
  | { readonly ran: true; readonly stores: readonly CleanupStoreResult[] };
export interface CleanupOptions {
  /** Valor de `CONTEXT` de Netlify. Solo `production` ejecuta la limpieza. */
  readonly deployContext: string | undefined;
  readonly config: Pick<
    AppConfig,
    | 'retentionCountersDays'
    | 'retentionSamplesDays'
    | 'retentionMetricsDays'
    | 'retentionGapsDays'
    | 'rateShortWindowSeconds'
  >;
  readonly nowMs: number;
  /** Abre una tienda por nombre completo (con el prefijo de contexto ya aplicado). */
  readonly openStore: (name: string) => BlobListStore;
  readonly log?: (message: string) => void;
}
interface Target {
  readonly name: string;
  readonly days: number;
  readonly windowSecondsByPrefix?: Readonly<Record<string, number>>;
}
async function cleanStore(store: BlobListStore, target: Target, nowMs: number): Promise<CleanupStoreResult> {
  const keys: string[] = [];
  let failed = 0;
  try {
    for await (const page of store.list({ paginate: true })) {
      for (const blob of page.blobs) keys.push(blob.key);
    }
  } catch {
    // Listado parcial o fallido: se limpia lo que se haya podido listar y se cuenta el fallo.
    failed++;
  }
  const retention =
    target.windowSecondsByPrefix === undefined
      ? { days: target.days }
      : { days: target.days, windowSecondsByPrefix: target.windowSecondsByPrefix };
  let deleted = 0;
  for (const key of selectExpired(keys, nowMs, retention)) {
    try {
      await store.delete(key);
      deleted++;
    } catch {
      failed++;
    }
  }
  return { store: target.name, listed: keys.length, deleted, failed };
}
export async function runCleanup(options: CleanupOptions): Promise<CleanupResult> {
  const log = options.log ?? ((message: string) => console.log(message));
  const context = (options.deployContext ?? '').trim().toLowerCase();
  if (context !== 'production') {
    log(JSON.stringify({ event: 'cleanup', ran: false, reason: 'not-production' }));
    return { ran: false, reason: 'not-production' };
  }
  const { config } = options;
  const prefix = storePrefixForContext(context);
  const targets: Target[] = [
    {
      name: 'chat-rate',
      days: config.retentionCountersDays,
      // `s` (chat) y `fs` (feedback) usan la ventana configurable; `status` una fija.
      windowSecondsByPrefix: {
        s: config.rateShortWindowSeconds,
        fs: config.rateShortWindowSeconds,
        status: STATUS_RATE_WINDOW_MS / 1000
      }
    },
    { name: 'chat-quota', days: config.retentionCountersDays },
    { name: 'chat-metrics', days: config.retentionMetricsDays },
    { name: 'chat-samples', days: config.retentionSamplesDays },
    { name: 'chat-gaps', days: config.retentionGapsDays }
  ];
  const stores: CleanupStoreResult[] = [];
  for (const target of targets) {
    let result: CleanupStoreResult;
    try {
      result = await cleanStore(options.openStore(`${prefix}${target.name}`), target, options.nowMs);
    } catch {
      result = { store: target.name, listed: 0, deleted: 0, failed: 1 };
    }
    stores.push(result);
  }
  log(JSON.stringify({ event: 'cleanup', ran: true, stores }));
  return { ran: true, stores };
}
