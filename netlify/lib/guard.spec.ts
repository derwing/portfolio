import { describe, expect, it } from 'vitest';
import { createBlobCounterStore } from './blob-counter';
import { createGuard, shouldWarnCap, type GuardConfig } from './guard';
import { FakeBlobStore } from './testing/fake-blob-store';

const NOW = Date.UTC(2025, 0, 15, 12, 0, 0);
const baseConfig: GuardConfig = {
  chatEnabled: true,
  rateShortMax: 15,
  rateShortWindowSeconds: 300,
  rateDailyMax: 60,
  globalDailyCap: 10
};

function setup(overrides: Partial<GuardConfig> = {}, flag: string | null = null) {
  const stores = new Map<string, FakeBlobStore>();
  const counters = createBlobCounterStore({
    openStore: (name) => {
      if (!stores.has(name)) stores.set(name, new FakeBlobStore());
      return stores.get(name) as FakeBlobStore;
    },
    sleep: async () => undefined
  });
  let flagReads = 0;
  let clock = NOW;
  const guard = createGuard({
    counters,
    config: { ...baseConfig, ...overrides },
    ipSalt: 'salt',
    now: () => clock,
    readFlag: async () => {
      flagReads++;
      return flag;
    }
  });
  return {
    guard,
    stores,
    flagReads: () => flagReads,
    advance: (ms: number) => {
      clock += ms;
    }
  };
}

describe('shouldWarnCap', () => {
  it('es verdadero desde ceil(0.8 * cap)', () => {
    expect(shouldWarnCap(159, 200)).toBe(false);
    expect(shouldWarnCap(160, 200)).toBe(true);
    expect(shouldWarnCap(8, 10)).toBe(true);
  });
});

describe('createGuard', () => {
  it('permite y devuelve remaining', async () => {
    const { guard } = setup();
    const decision = await guard.check('1.2.3.4');
    expect(decision).toMatchObject({ allowed: true, remaining: 59, capWarning: false });
  });

  it('CHAT_DISABLED si CHAT_ENABLED no está activo, sin leer Blobs', async () => {
    const { guard, flagReads } = setup({ chatEnabled: false });
    expect(await guard.check('1.2.3.4')).toMatchObject({ allowed: false, error: 'CHAT_DISABLED', status: 503 });
    expect(flagReads()).toBe(0);
  });

  it('CHAT_DISABLED si el flag está en off y cachea la lectura 30 s', async () => {
    const { guard, flagReads, advance } = setup({}, 'off');
    expect(await guard.check('1.2.3.4')).toMatchObject({ allowed: false, error: 'CHAT_DISABLED' });
    await guard.check('1.2.3.4');
    expect(flagReads()).toBe(1);
    advance(30_001);
    await guard.check('1.2.3.4');
    expect(flagReads()).toBe(2);
  });

  it('UNAVAILABLE (falla cerrada) si Blobs falla', async () => {
    const { guard, stores } = setup();
    await guard.check('1.2.3.4');
    for (const store of stores.values()) store.failWith = new Error('boom');
    expect(await guard.check('5.6.7.8')).toEqual({ allowed: false, error: 'UNAVAILABLE', status: 503 });
  });

  it('UNAVAILABLE si falla la lectura del flag', async () => {
    const guard = createGuard({
      counters: createBlobCounterStore({ openStore: () => new FakeBlobStore() }),
      config: baseConfig,
      ipSalt: 'salt',
      readFlag: async () => {
        throw new Error('down');
      }
    });
    expect(await guard.check('1.2.3.4')).toMatchObject({ allowed: false, error: 'UNAVAILABLE' });
  });

  it('RATE_LIMIT con Retry-After al superar el límite corto', async () => {
    const { guard } = setup({ rateShortMax: 2, globalDailyCap: 100 });
    await guard.check('1.2.3.4');
    await guard.check('1.2.3.4');
    const decision = await guard.check('1.2.3.4');
    expect(decision).toMatchObject({ allowed: false, error: 'RATE_LIMIT', status: 429 });
    expect(decision.allowed === false && decision.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('CAP_REACHED al agotar el Global_Cap y avisa una sola vez al 80 %', async () => {
    const { guard } = setup({ globalDailyCap: 10 });
    const warnings: boolean[] = [];
    for (let i = 0; i < 10; i++) {
      const d = await guard.check(`10.0.0.${i}`);
      expect(d.allowed).toBe(true);
      warnings.push(d.allowed && d.capWarning);
    }
    expect(warnings.filter(Boolean)).toHaveLength(1);
    expect(warnings[7]).toBe(true);
    const blocked = await guard.check('10.0.0.99');
    expect(blocked).toMatchObject({ allowed: false, error: 'CAP_REACHED', status: 503 });
  });
});
