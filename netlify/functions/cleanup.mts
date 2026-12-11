import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { loadConfig } from '../lib/config';
import { runCleanup, type BlobListStore } from '../lib/cleanup';
/** Limpieza diaria de contadores, muestras y métricas vencidos. Solo actúa en producción. */
export default async (): Promise<void> => {
  const netlify = (globalThis as { Netlify?: { env?: { get(name: string): string | undefined } } }).Netlify;
  await runCleanup({
    deployContext: netlify?.env?.get('CONTEXT') ?? process.env['CONTEXT'],
    config: loadConfig(),
    nowMs: Date.now(),
    openStore: (name) => getStore({ name, consistency: 'strong' }) as unknown as BlobListStore
  });
};
export const config: Config = { schedule: '@daily' };
