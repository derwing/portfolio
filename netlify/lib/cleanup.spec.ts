import { describe, expect, it } from 'vitest';
import { runCleanup } from './cleanup';
import { DEFAULTS } from './config';
import { FakeBlobStore } from './testing/fake-blob-store';
const NOW = Date.UTC(2025, 5, 15, 12);
const day = (ago: number) => new Date(NOW - ago * 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');
const config = {
  retentionCountersDays: DEFAULTS.retentionCountersDays,
  retentionSamplesDays: DEFAULTS.retentionSamplesDays,
  retentionMetricsDays: DEFAULTS.retentionMetricsDays,
  retentionGapsDays: DEFAULTS.retentionGapsDays,
  rateShortWindowSeconds: DEFAULTS.rateShortWindowSeconds
};
async function seed(store: FakeBlobStore, keys: string[]) {
  for (const key of keys) await store.set(key, '{"count":1}', { onlyIfNew: true });
}
function setup() {
  const stores = new Map<string, FakeBlobStore>();
  const openStore = (name: string) => {
    if (!stores.has(name)) stores.set(name, new FakeBlobStore());
    return stores.get(name)!;
  };
  return { stores, openStore };
}
const keysOf = async (s: FakeBlobStore) => {
  const out: string[] = [];
  for await (const p of s.list()) out.push(...p.blobs.map((b) => b.key));
  return out.sort();
};
/** **Validates: Requirements 7.14, 7.19, 12.6, 12.10** */
describe('runCleanup', () => {
  it('fuera de producción sale sin abrir ni borrar nada', async () => {
    const { stores, openStore } = setup();
    const logs: string[] = [];
    const r = await runCleanup({
      deployContext: 'deploy-preview',
      config,
      nowMs: NOW,
      openStore,
      log: (m) => logs.push(m)
    });
    expect(r).toEqual({ ran: false, reason: 'not-production' });
    expect(stores.size).toBe(0);
    expect(logs).toHaveLength(1);
  });
  it('borra solo lo vencido por tienda según su retención y no registra claves', async () => {
    const { stores, openStore } = setup();
    await seed(openStore('chat-quota') as FakeBlobStore, [day(0), day(1), day(3)]);
    await seed(openStore('chat-metrics') as FakeBlobStore, [`${day(10)}/requests`, `${day(91)}/requests`]);
    await seed(openStore('chat-samples') as FakeBlobStore, [`samples/${day(5)}/a`, `samples/${day(31)}/b`]);
    await seed(openStore('chat-rate') as FakeBlobStore, [`d/hash123/${day(1)}`, `d/hash123/${day(4)}`]);
    const logs: string[] = [];
    const r = await runCleanup({
      deployContext: 'production',
      config,
      nowMs: NOW,
      openStore,
      log: (m) => logs.push(m)
    });
    expect(r.ran && r.stores.map((s) => s.deleted)).toEqual([1, 1, 1, 1, 0]);
    expect(await keysOf(stores.get('chat-quota')!)).toEqual([day(0), day(1)].sort());
    expect(await keysOf(stores.get('chat-metrics')!)).toEqual([`${day(10)}/requests`]);
    expect(await keysOf(stores.get('chat-samples')!)).toEqual([`samples/${day(5)}/a`]);
    expect(logs.join('')).not.toContain('hash123');
  });
  it('borra contadores de estado y feedback vencidos y muestras `{yyyymmdd}/{uuid}`', async () => {
    const { stores, openStore } = setup();
    const win = (ago: number, sec: number) => Math.floor((NOW - ago * 86_400_000) / (sec * 1000));
    const w = config.rateShortWindowSeconds;
    await seed(openStore('chat-rate') as FakeBlobStore, [
      `status/h/${win(5, 300)}`,
      `status/h/${win(0, 300)}`,
      `fs/h/${win(5, w)}`,
      `fs/h/${win(0, w)}`,
      `fd/h/${day(5)}`,
      `fd/h/${day(0)}`
    ]);
    await seed(openStore('chat-samples') as FakeBlobStore, [`${day(40)}/u1`, `${day(2)}/u2`]);
    await seed(openStore('chat-gaps') as FakeBlobStore, [`${day(200)}/g1`, `${day(40)}/g2`]);
    await runCleanup({ deployContext: 'production', config, nowMs: NOW, openStore, log: () => undefined });
    expect(await keysOf(stores.get('chat-rate')!)).toEqual(
      [`status/h/${win(0, 300)}`, `fs/h/${win(0, w)}`, `fd/h/${day(0)}`].sort()
    );
    expect(await keysOf(stores.get('chat-samples')!)).toEqual([`${day(2)}/u2`]);
    // Los huecos de conocimiento duran más (180 días por defecto).
    expect(await keysOf(stores.get('chat-gaps')!)).toEqual([`${day(40)}/g2`]);
  });
  it('un error al borrar una clave o abrir una tienda no detiene el resto', async () => {
    const { stores, openStore } = setup();
    const quota = openStore('chat-quota') as FakeBlobStore;
    await seed(quota, [day(3), day(4)]);
    quota.failDeleteKeys.add(day(3));
    await seed(openStore('chat-samples') as FakeBlobStore, [`samples/${day(40)}/x`]);
    const open = (name: string) => {
      if (name === 'chat-metrics') throw new Error('boom');
      return openStore(name);
    };
    const r = await runCleanup({
      deployContext: 'production',
      config,
      nowMs: NOW,
      openStore: open,
      log: () => undefined
    });
    if (!r.ran) throw new Error('should run');
    expect(r.stores.map((s) => [s.store, s.deleted, s.failed])).toEqual([
      ['chat-rate', 0, 0],
      ['chat-quota', 1, 1],
      ['chat-metrics', 0, 1],
      ['chat-samples', 1, 0],
      ['chat-gaps', 0, 0]
    ]);
    expect(await keysOf(stores.get('chat-quota')!)).toEqual([day(3)]);
  });
});
