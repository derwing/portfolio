import { describe, expect, it } from 'vitest';
import { createBlobCounterStore } from './blob-counter';
import { createFeedbackHandler, type FeedbackConfig } from './feedback-handler';
import { metricKey } from './logging';
import { FakeBlobStore } from './testing/fake-blob-store';

const ORIGIN = 'https://derwing-portfolio.netlify.app';
const NOW = Date.UTC(2025, 0, 2, 12);
const CONFIG: FeedbackConfig = {
  allowedOrigins: [ORIGIN],
  allowPreviewOrigins: false,
  rateShortMax: 2,
  rateShortWindowSeconds: 300,
  rateDailyMax: 5
};

function setup(overrides: { ipSalt?: string | undefined } = {}) {
  const blobs = new FakeBlobStore();
  const counters = createBlobCounterStore({ openStore: () => blobs, sleep: async () => undefined });
  const handler = createFeedbackHandler({
    counters,
    config: CONFIG,
    ipSalt: 'ipSalt' in overrides ? overrides.ipSalt : 'salt',
    now: () => NOW
  });
  return { blobs, handler };
}

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request('https://x.test/api/feedback', {
    method: 'POST',
    body,
    headers: { origin: ORIGIN, 'content-type': 'application/json', ...headers }
  });
}

const CTX = { ip: '203.0.113.5' };

describe('feedback handler', () => {
  it('acepta un voto, responde 204 y suma la métrica sin tocar el Global_Cap', async () => {
    const { handler, blobs } = setup();
    const response = await handler(post('{"vote":"up"}'), CTX);
    expect(response.status).toBe(204);
    expect(blobs.peek(metricKey(NOW, 'votesUp'))).toMatchObject({ count: 1 });
    expect(blobs.peek('20250102')).toBeUndefined();
  });

  it('suma votesDown con un voto negativo', async () => {
    const { handler, blobs } = setup();
    await handler(post('{"vote":"down"}'), CTX);
    expect(blobs.peek(metricKey(NOW, 'votesDown'))).toMatchObject({ count: 1 });
  });

  it('responde 405 con Allow en métodos distintos de POST', async () => {
    const { handler } = setup();
    const response = await handler(new Request('https://x.test/api/feedback', { method: 'OPTIONS' }), CTX);
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('POST');
  });

  it('rechaza origen no permitido con 403', async () => {
    const { handler } = setup();
    expect((await handler(post('{"vote":"up"}', { origin: 'https://evil.test' }), CTX)).status).toBe(403);
  });

  it('rechaza Content-Type, JSON y voto inválidos con 400', async () => {
    const { handler } = setup();
    expect((await handler(post('{"vote":"up"}', { 'content-type': 'text/plain' }), CTX)).status).toBe(400);
    expect((await handler(post('{nope'), CTX)).status).toBe(400);
    expect((await handler(post('{"vote":"meh"}'), CTX)).status).toBe(400);
  });

  it('rechaza cuerpos grandes con 413', async () => {
    const { handler } = setup();
    expect((await handler(post(JSON.stringify({ vote: 'up', pad: 'x'.repeat(400) })), CTX)).status).toBe(413);
  });

  it('limita por IP con 429 y Retry-After', async () => {
    const { handler } = setup();
    await handler(post('{"vote":"up"}'), CTX);
    await handler(post('{"vote":"up"}'), CTX);
    const response = await handler(post('{"vote":"up"}'), CTX);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
  });

  it('falla cerrada con 503 si Blobs no responde o falta la sal', async () => {
    const down = setup();
    down.blobs.failWith = new Error('down');
    const response = await down.handler(post('{"vote":"up"}'), CTX);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'UNAVAILABLE' });
    expect((await setup({ ipSalt: undefined }).handler(post('{"vote":"up"}'), CTX)).status).toBe(503);
  });
});
