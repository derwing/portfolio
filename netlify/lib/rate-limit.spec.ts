import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hashIp } from './ip-hash';
import { DAY_MS, evaluateLimits, type LimitConfig, type LimitState } from './rate-limit';

const CFG: LimitConfig = { shortMax: 15, shortWindowMs: 300_000, dailyMax: 60 };
const NUM_RUNS = 200;

const configArb = fc.record({
  shortMax: fc.integer({ min: 1, max: 20 }),
  shortWindowMs: fc.integer({ min: 1, max: 600 }).map((s) => s * 1000),
  dailyMax: fc.integer({ min: 1, max: 80 })
});

/** Simula los contadores de ventana fija que mantiene el guard (solo cuentan las aceptadas). */
function simulate(cfg: LimitConfig, times: number[]) {
  const short = new Map<number, number>();
  const daily = new Map<number, number>();
  const results: { now: number; accepted: boolean; decision: ReturnType<typeof evaluateLimits> }[] = [];
  for (const now of times) {
    const w = Math.floor(now / cfg.shortWindowMs);
    const d = Math.floor(now / DAY_MS);
    const state: LimitState = { shortCount: short.get(w) ?? 0, dailyCount: daily.get(d) ?? 0 };
    const decision = evaluateLimits(state, cfg, now);
    if (decision.allowed) {
      short.set(w, state.shortCount + 1);
      daily.set(d, state.dailyCount + 1);
    }
    results.push({ now, accepted: decision.allowed, decision });
  }
  return results;
}

describe('evaluateLimits (ejemplos)', () => {
  it('acepta bajo los límites y calcula lo que queda del día', () => {
    expect(evaluateLimits({ shortCount: 0, dailyCount: 0 }, CFG, 0)).toEqual({ allowed: true, remainingDaily: 59 });
    expect(evaluateLimits({ shortCount: 14, dailyCount: 59 }, CFG, 0)).toEqual({ allowed: true, remainingDaily: 0 });
  });

  it('rechaza con scope short al llegar a shortMax', () => {
    const now = 2 * 300_000 + 100_000;
    expect(evaluateLimits({ shortCount: 15, dailyCount: 15 }, CFG, now)).toEqual({
      allowed: false,
      scope: 'short',
      retryAfterSeconds: 200
    });
  });

  it('rechaza con scope daily al llegar a dailyMax', () => {
    const now = 3 * DAY_MS + 86_399_000;
    expect(evaluateLimits({ shortCount: 1, dailyCount: 60 }, CFG, now)).toEqual({
      allowed: false,
      scope: 'daily',
      retryAfterSeconds: 1
    });
  });

  it('prioriza el límite diario cuando ambos se superan', () => {
    const decision = evaluateLimits({ shortCount: 15, dailyCount: 60 }, CFG, 1000);
    expect(decision).toMatchObject({ allowed: false, scope: 'daily' });
  });

  it('redondea Retry-After hacia arriba y nunca devuelve menos de 1', () => {
    expect(evaluateLimits({ shortCount: 15, dailyCount: 0 }, CFG, 299_999)).toMatchObject({ retryAfterSeconds: 1 });
    expect(evaluateLimits({ shortCount: 15, dailyCount: 0 }, CFG, 299_001)).toMatchObject({ retryAfterSeconds: 1 });
    expect(evaluateLimits({ shortCount: 15, dailyCount: 0 }, CFG, 298_999)).toMatchObject({ retryAfterSeconds: 2 });
  });

  it('en el instante exacto del cambio de ventana el Retry-After es la ventana completa', () => {
    expect(evaluateLimits({ shortCount: 15, dailyCount: 0 }, CFG, 300_000)).toMatchObject({ retryAfterSeconds: 300 });
    expect(evaluateLimits({ shortCount: 0, dailyCount: 60 }, CFG, DAY_MS)).toMatchObject({ retryAfterSeconds: 86_400 });
  });

  it('tras el cambio de ventana corta, un contador nuevo vuelve a aceptar', () => {
    const before = evaluateLimits({ shortCount: 15, dailyCount: 15 }, CFG, 299_999);
    const after = evaluateLimits({ shortCount: 0, dailyCount: 15 }, CFG, 300_000);
    expect(before.allowed).toBe(false);
    expect(after).toEqual({ allowed: true, remainingDaily: 44 });
  });

  it('IP desconocida: hashIp agrupa todo valor ausente o vacío en un único cubo estricto', async () => {
    const salt = 'sal-de-prueba';
    const hashes = await Promise.all([undefined, null, '', '   ', 'unknown', 'UNKNOWN'].map((ip) => hashIp(ip, salt)));
    expect(new Set(hashes).size).toBe(1);

    // Un solo cubo compartido por todos los clientes sin IP: agota shortMax con solicitudes de "distintos" clientes.
    const results = simulate(
      CFG,
      Array.from({ length: 20 }, (_, i) => 1000 + i)
    );
    expect(results.filter((r) => r.accepted)).toHaveLength(15);
  });
});

describe('Property 11: Límites por IP', () => {
  /**
   * **Validates: Requirements 7.4, 7.5, 7.9**
   */
  it('nunca acepta más de shortMax por ventana corta ni más de dailyMax por día', () => {
    fc.assert(
      fc.property(configArb, fc.array(fc.integer({ min: 0, max: 3 * DAY_MS }), { maxLength: 300 }), (cfg, rawTimes) => {
        const times = [...rawTimes].sort((a, b) => a - b);
        const acceptedPerWindow = new Map<number, number>();
        const acceptedPerDay = new Map<number, number>();
        for (const r of simulate(cfg, times)) {
          if (!r.accepted) continue;
          const w = Math.floor(r.now / cfg.shortWindowMs);
          const d = Math.floor(r.now / DAY_MS);
          acceptedPerWindow.set(w, (acceptedPerWindow.get(w) ?? 0) + 1);
          acceptedPerDay.set(d, (acceptedPerDay.get(d) ?? 0) + 1);
        }
        for (const n of acceptedPerWindow.values()) expect(n).toBeLessThanOrEqual(cfg.shortMax);
        for (const n of acceptedPerDay.values()) expect(n).toBeLessThanOrEqual(cfg.dailyMax);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  /**
   * **Validates: Requirements 7.4, 7.5, 7.9**
   */
  it('cada rechazo trae retryAfterSeconds en (0, duración de su ventana]', () => {
    fc.assert(
      fc.property(configArb, fc.array(fc.integer({ min: 0, max: 2 * DAY_MS }), { maxLength: 300 }), (cfg, rawTimes) => {
        const times = [...rawTimes].sort((a, b) => a - b);
        for (const r of simulate(cfg, times)) {
          if (r.decision.allowed) continue;
          const windowMs = r.decision.scope === 'daily' ? DAY_MS : cfg.shortWindowMs;
          expect(Number.isInteger(r.decision.retryAfterSeconds)).toBe(true);
          expect(r.decision.retryAfterSeconds).toBeGreaterThan(0);
          expect(r.decision.retryAfterSeconds).toBeLessThanOrEqual(Math.ceil(windowMs / 1000));
        }
      }),
      { numRuns: NUM_RUNS }
    );
  });

  /**
   * **Validates: Requirements 7.4, 7.5, 7.9**
   */
  it('esperar Retry-After segundos libera la ventana del ámbito rechazado', () => {
    fc.assert(
      fc.property(
        configArb,
        fc.integer({ min: 0, max: 2 * DAY_MS }),
        fc.constantFrom<'short' | 'daily'>('short', 'daily'),
        (cfg, now, scope) => {
          const state: LimitState =
            scope === 'daily'
              ? { shortCount: 0, dailyCount: cfg.dailyMax }
              : { shortCount: cfg.shortMax, dailyCount: 0 };
          const decision = evaluateLimits(state, cfg, now);
          if (decision.allowed) throw new Error('debía rechazar');
          const windowMs = scope === 'daily' ? DAY_MS : cfg.shortWindowMs;
          const later = now + decision.retryAfterSeconds * 1000;
          expect(Math.floor(later / windowMs)).toBeGreaterThan(Math.floor(now / windowMs));
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  /**
   * **Validates: Requirements 7.4, 7.5, 7.9**
   */
  it('remainingDaily nunca es negativo y coincide con dailyMax - dailyCount - 1', () => {
    fc.assert(
      fc.property(
        configArb,
        fc.nat(100),
        fc.nat(100),
        fc.integer({ min: 0, max: DAY_MS }),
        (cfg, shortCount, dailyCount, now) => {
          const d = evaluateLimits({ shortCount, dailyCount }, cfg, now);
          if (d.allowed) {
            expect(d.remainingDaily).toBeGreaterThanOrEqual(0);
            expect(d.remainingDaily).toBe(cfg.dailyMax - dailyCount - 1);
          } else {
            expect(shortCount >= cfg.shortMax || dailyCount >= cfg.dailyMax).toBe(true);
          }
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });
});
