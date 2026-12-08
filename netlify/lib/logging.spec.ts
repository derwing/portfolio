import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createBlobCounterStore } from './blob-counter';
import { buildLogEvent, metricKey, metricsForRequest, recordMetrics, type LogContext } from './logging';
import { FakeBlobStore } from './testing/fake-blob-store';

/** **Validates: Requirements 12.7, 12.8, 18.1, 18.2** */
describe('buildLogEvent', () => {
  it('no contiene texto, IP, hash ni API key y sí los campos obligatorios', () => {
    const word = fc.stringMatching(/^[A-Za-z0-9]{12,24}$/);
    fc.assert(
      fc.property(word, word, word, word, (text, ip, hash, key) => {
        const ctx = {
          nowMs: Date.UTC(2025, 0, 1),
          status: 200,
          latencyMs: 123.4,
          model: 'gemini-test',
          messageCount: 3,
          tool: { name: 'show_cv', accepted: true },
          text,
          ip,
          ipHash: hash,
          apiKey: key
        } as LogContext;
        const json = JSON.stringify(buildLogEvent(ctx));
        for (const secret of [text, ip, hash, key]) {
          expect(json).not.toContain(secret);
        }
        const parsed = JSON.parse(json) as Record<string, unknown>;
        for (const field of ['ts', 'status', 'latencyMs', 'model', 'messageCount']) {
          expect(parsed).toHaveProperty(field);
        }
        expect(Object.keys(parsed).filter((k) => /text|ip|hash|key|message$/i.test(k))).toEqual([]);
      }),
      { numRuns: 100 }
    );
  });

  it('incluye código de error y acciones', () => {
    const e = buildLogEvent({
      nowMs: 0,
      status: 502,
      latencyMs: 5,
      model: 'm',
      messageCount: 1,
      errorCode: 'UPSTREAM',
      toolsDropped: 1
    });
    expect(e).toMatchObject({ errorCode: 'UPSTREAM', toolsAccepted: 0, toolsDropped: 1 });
  });
});

describe('métricas diarias', () => {
  it('registra contadores con clave por día', async () => {
    const blobs = new FakeBlobStore();
    const counters = createBlobCounterStore({ openStore: () => blobs, sleep: async () => undefined });
    const now = Date.UTC(2025, 0, 2);
    const names = metricsForRequest({ errorCode: 'UPSTREAM', toolsAccepted: 1 });
    expect(names).toEqual(['requests', 'errors.UPSTREAM', 'toolsAccepted']);
    expect(await recordMetrics(counters, now, names)).toBe(true);
    expect(blobs.peek(metricKey(now, 'requests'))).toMatchObject({ count: 1 });
  });

  it('nunca lanza si Blobs falla', async () => {
    const blobs = new FakeBlobStore();
    blobs.failWith = new Error('down');
    const counters = createBlobCounterStore({ openStore: () => blobs });
    await expect(recordMetrics(counters, 0, ['requests'])).resolves.toBe(false);
  });
});
