import { describe, expect, it } from 'vitest';
import { createBlobCounterStore } from './blob-counter';
import { handleStatus, STATUS_RATE_MAX, type StatusConfig } from './status-handler';
import { utcDayKey } from './guard';
import { FakeBlobStore } from './testing/fake-blob-store';

const NOW = Date.UTC(2025, 0, 15, 12, 0, 0);
const ORIGIN = 'https://derwing-portfolio.netlify.app';
const baseConfig: StatusConfig = {
  chatEnabled: true,
  globalDailyCap: 2,
  allowedOrigins: [ORIGIN],
  allowPreviewOrigins: false
};

function setup(flag: string | null = null, config: StatusConfig = baseConfig) {
  const stores = new Map<string, FakeBlobStore>();
  const counters = createBlobCounterStore({
    openStore: (name) => {
      if (!stores.has(name)) stores.set(name, new FakeBlobStore());
      return stores.get(name) as FakeBlobStore;
    },
    sleep: async () => undefined
  });
  const call = (init: RequestInit = {}, headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) =>
    handleStatus(new Request('https://x.test/api/status', { method: 'GET', ...init, headers }), '1.2.3.4', {
      counters,
      readFlag: async () => flag,
      config,
      ipSalt: 'salt',
      now: () => NOW
    });
  return { counters, call };
}

describe('handleStatus', () => {
  it('devuelve enabled y no incrementa el cap', async () => {
    const { call, counters } = setup();
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: true, capReached: false });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await counters.get('chat-quota', utcDayKey(NOW))).toBe(0);
  });

  it('capReached cuando la cuota alcanza el cap', async () => {
    const { call, counters } = setup();
    await counters.increment('chat-quota', utcDayKey(NOW));
    await counters.increment('chat-quota', utcDayKey(NOW));
    expect(await (await call()).json()).toEqual({ enabled: true, capReached: true });
  });

  it('kill switch por env y por flag', async () => {
    expect(await (await setup(null, { ...baseConfig, chatEnabled: false }).call()).json()).toMatchObject({
      enabled: false
    });
    expect(await (await setup('off').call()).json()).toMatchObject({ enabled: false });
  });

  it('405 con Allow para otros métodos', async () => {
    const res = await setup().call({ method: 'POST' });
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('GET');
  });

  it('403 con origen no permitido', async () => {
    const res = await setup().call({}, { origin: 'https://evil.test' });
    expect(res.status).toBe(403);
  });

  it('429 con Retry-After tras 60 peticiones', async () => {
    const { call } = setup();
    for (let i = 0; i < STATUS_RATE_MAX; i++) {
      expect((await call()).status).toBe(200);
    }
    const res = await call();
    expect(res.status).toBe(429);
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
  });

  it('503 UNAVAILABLE si Blobs falla', async () => {
    const res = await handleStatus(
      new Request('https://x.test/api/status', { headers: { 'sec-fetch-site': 'same-origin' } }),
      '1.2.3.4',
      {
        counters: {
          get: async () => {
            throw new Error('boom');
          },
          increment: async () => 1
        },
        readFlag: async () => null,
        config: baseConfig,
        ipSalt: 'salt'
      }
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'UNAVAILABLE' });
  });
});
