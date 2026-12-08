import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  COUNTER_MAX_RETRIES,
  COUNTER_RETRY_MAX_MS,
  COUNTER_RETRY_MIN_MS,
  CounterUnavailableError,
  createBlobCounterStore,
  storePrefixForContext
} from './blob-counter';
import { FakeBlobStore } from './testing/fake-blob-store';

const KEY = 'ip-hash';

/** Espera simulada: registra los milisegundos y cede el turno al resto de tareas. */
function makeSleep() {
  const waits: number[] = [];
  const sleep = async (ms: number) => {
    waits.push(ms);
    await Promise.resolve();
  };
  return { waits, sleep };
}

function setup(options: { maxRetries?: number; random?: () => number; deployContext?: string } = {}) {
  const fake = new FakeBlobStore();
  const opened: string[] = [];
  const { waits, sleep } = makeSleep();
  const counter = createBlobCounterStore({
    ...options,
    sleep,
    random: options.random ?? (() => 0),
    openStore: (name) => {
      opened.push(name);
      return fake;
    }
  });
  return { fake, counter, opened, waits };
}

describe('blob-counter: operaciones básicas', () => {
  it('get devuelve 0 si la clave no existe', async () => {
    const { counter } = setup();
    expect(await counter.get('chat-rate', KEY)).toBe(0);
  });

  it('increment crea la clave con onlyIfNew y luego incrementa con onlyIfMatch', async () => {
    const { counter, fake } = setup();
    expect(await counter.increment('chat-rate', KEY)).toBe(1);
    expect(await counter.increment('chat-rate', KEY)).toBe(2);
    expect(await counter.get('chat-rate', KEY)).toBe(2);
    expect(fake.peek(KEY)).toEqual({ count: 2 });
    expect(fake.setCalls).toBe(2);
  });

  it('conserva los campos adicionales del registro', async () => {
    const { counter, fake } = setup();
    await counter.increment('chat-rate', KEY);
    const raw = fake.peek(KEY) as Record<string, unknown>;
    await fake.set(KEY, JSON.stringify({ ...raw, windowStart: 7 }), { onlyIfMatch: '"1"' });
    await counter.increment('chat-rate', KEY);
    expect(fake.peek(KEY)).toEqual({ count: 2, windowStart: 7 });
  });
});

describe('blob-counter: reintentos', () => {
  it('modified:false se reintenta con espera acotada y acaba en éxito', async () => {
    const { counter, fake, waits } = setup();
    fake.forceConflicts = 2;
    expect(await counter.increment('chat-rate', KEY)).toBe(1);
    expect(fake.setCalls).toBe(3);
    expect(waits).toHaveLength(2);
  });

  it('un 404 de onlyIfMatch (clave borrada tras la lectura) es un conflicto reintentable', async () => {
    const { counter, fake } = setup();
    await counter.increment('chat-rate', KEY);
    let removed = false;
    fake.afterRead = (key) => {
      if (!removed) {
        removed = true;
        fake.remove(key);
      }
    };
    // Primer intento: lee 1, la clave se borra, onlyIfMatch da 404. Segundo: onlyIfNew crea con 1.
    expect(await counter.increment('chat-rate', KEY)).toBe(1);
    expect(fake.setCalls).toBe(3);
  });

  it('la espera usa random dentro de [MIN, MAX]', async () => {
    for (const [r, expected] of [
      [0, COUNTER_RETRY_MIN_MS],
      [0.999999, COUNTER_RETRY_MAX_MS]
    ] as const) {
      const { counter, fake, waits } = setup({ random: () => r });
      fake.forceConflicts = 1;
      await counter.increment('chat-rate', KEY);
      expect(waits).toEqual([expected]);
    }
  });

  it('no espera antes del primer intento', async () => {
    const { counter, waits } = setup();
    await counter.increment('chat-rate', KEY);
    expect(waits).toEqual([]);
  });
});

describe('blob-counter: agotamiento y fallo cerrado', () => {
  it('agota los reintentos con CounterUnavailableError tras maxRetries + 1 intentos', async () => {
    const { counter, fake } = setup();
    fake.forceConflicts = 1000;
    await expect(counter.increment('chat-rate', KEY)).rejects.toBeInstanceOf(CounterUnavailableError);
    expect(fake.setCalls).toBe(COUNTER_MAX_RETRIES + 1);
  });

  it('respeta maxRetries personalizado', async () => {
    const { counter, fake } = setup({ maxRetries: 1 });
    fake.forceConflicts = 1000;
    await expect(counter.increment('chat-rate', KEY)).rejects.toMatchObject({
      name: 'CounterUnavailableError',
      message: 'COUNTER_RETRIES_EXHAUSTED'
    });
    expect(fake.setCalls).toBe(2);
  });

  it('un error no reintentable al leer o escribir falla cerrado sin filtrar detalles', async () => {
    const { counter, fake } = setup();
    fake.failWith = new Error('secret provider detail');
    await expect(counter.increment('chat-rate', KEY)).rejects.toMatchObject({ message: 'COUNTER_UNAVAILABLE' });
    await expect(counter.get('chat-rate', KEY)).rejects.toMatchObject({ message: 'COUNTER_UNAVAILABLE' });
    expect(fake.setCalls).toBe(0);
  });

  it('un error de set distinto del 404 no se reintenta', async () => {
    const { fake } = setup();
    const failing = createBlobCounterStore({
      sleep: async () => undefined,
      openStore: () => ({
        getWithMetadata: (k) => fake.getWithMetadata(k),
        set: async () => {
          fake.setCalls++;
          const error = new Error('boom') as Error & { status: number };
          error.name = 'BlobsInternalError';
          error.status = 500;
          throw error;
        }
      })
    });
    await expect(failing.increment('chat-rate', KEY)).rejects.toBeInstanceOf(CounterUnavailableError);
    expect(fake.setCalls).toBe(1);
  });

  it('un 404 en onlyIfNew no se trata como conflicto', async () => {
    const { fake } = setup();
    const store = createBlobCounterStore({
      sleep: async () => undefined,
      openStore: () => ({
        getWithMetadata: async () => null,
        set: async () => {
          fake.setCalls++;
          const error = new Error('nf') as Error & { status: number };
          error.name = 'BlobsInternalError';
          error.status = 404;
          throw error;
        }
      })
    });
    await expect(store.increment('chat-rate', KEY)).rejects.toBeInstanceOf(CounterUnavailableError);
    expect(fake.setCalls).toBe(1);
  });

  it.each([
    ['no es un objeto', 'x'],
    ['count negativo', { count: -1 }],
    ['count no entero', { count: 1.5 }],
    ['sin count', {}]
  ])('registro corrupto (%s) falla cerrado', async (_label, data) => {
    const { counter, fake } = setup();
    await fake.set(KEY, JSON.stringify(data), { onlyIfNew: true });
    await expect(counter.get('chat-rate', KEY)).rejects.toMatchObject({ message: 'COUNTER_CORRUPT' });
    await expect(counter.increment('chat-rate', KEY)).rejects.toMatchObject({ message: 'COUNTER_CORRUPT' });
  });

  it('sin ETag no hace una escritura ciega', async () => {
    const store = createBlobCounterStore({
      openStore: () => ({
        getWithMetadata: async () => ({ data: { count: 1 } }),
        set: async () => {
          throw new Error('no debería llamarse');
        }
      })
    });
    await expect(store.increment('chat-rate', KEY)).rejects.toMatchObject({ message: 'COUNTER_NO_ETAG' });
  });
});

describe('blob-counter: prefijo de tienda por contexto de deploy', () => {
  it.each([
    [undefined, ''],
    ['', ''],
    ['production', ''],
    ['PRODUCTION', ''],
    ['deploy-preview', 'deploy-preview-'],
    ['branch-deploy', 'branch-deploy-'],
    ['Dev Ctx/1', 'dev-ctx-1-']
  ])('storePrefixForContext(%j) = %j', (ctx, expected) => {
    expect(storePrefixForContext(ctx)).toBe(expected);
  });

  it('abre la tienda con el prefijo del contexto', async () => {
    const preview = setup({ deployContext: 'deploy-preview' });
    await preview.counter.increment('chat-quota', KEY);
    await preview.counter.get('chat-metrics', KEY);
    expect(new Set(preview.opened)).toEqual(new Set(['deploy-preview-chat-quota', 'deploy-preview-chat-metrics']));

    const prod = setup({ deployContext: 'production' });
    await prod.counter.increment('chat-rate', KEY);
    expect(prod.opened).toEqual(['chat-rate']);
  });
});

describe('blob-counter: concurrencia CAS', () => {
  /** Lanza N incrementos concurrentes y devuelve los valores de los que tuvieron éxito. */
  async function runConcurrent(n: number, maxRetries: number, seed: number) {
    const fake = new FakeBlobStore();
    let state = seed;
    const random = () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };
    const counter = createBlobCounterStore({
      maxRetries,
      random,
      sleep: () => Promise.resolve(),
      openStore: () => fake
    });
    const results = await Promise.allSettled(Array.from({ length: n }, () => counter.increment('chat-rate', KEY)));
    const ok = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const failed = results.filter((r) => r.status === 'rejected');
    return { fake, ok, failed };
  }

  it('con ejecución en paso sincronizado gana un incremento por ronda: N = intentos totales tienen éxito', async () => {
    const { fake, ok, failed } = await runConcurrent(COUNTER_MAX_RETRIES + 1, COUNTER_MAX_RETRIES, 1);
    expect(failed).toHaveLength(0);
    expect(ok.slice().sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(fake.peek(KEY)).toEqual({ count: 7 });
  });

  it('con más incrementos que intentos, los sobrantes fallan cerrados y el contador solo cuenta los éxitos', async () => {
    const { fake, ok, failed } = await runConcurrent(10, COUNTER_MAX_RETRIES, 1);
    expect(ok).toHaveLength(7);
    expect(failed).toHaveLength(3);
    expect(fake.peek(KEY)).toEqual({ count: 7 });
  });

  /**
   * Feature: portfolio-ai-assistant, Property 13: Contadores CAS bajo concurrencia
   * **Validates: Requirements 7.8, 7.12**
   */
  it('Property 13: el contador final es igual al número de incrementos con éxito', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 30 }),
        fc.integer({ min: 0, max: 8 }),
        fc.integer({ min: 1, max: 2 ** 30 }),
        async (n, maxRetries, seed) => {
          const { fake, ok, failed } = await runConcurrent(n, maxRetries, seed);
          expect(ok.length + failed.length).toBe(n);
          // Los fallos son siempre el error controlado.
          for (const f of failed) {
            expect((f as PromiseRejectedResult).reason).toBeInstanceOf(CounterUnavailableError);
          }
          // Ningún éxito se pierde: el contador final coincide con los éxitos.
          const stored = fake.peek(KEY) as { count: number } | undefined;
          expect(stored?.count ?? 0).toBe(ok.length);
          // Cada éxito devolvió un valor distinto (sin duplicados).
          expect(new Set(ok).size).toBe(ok.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
