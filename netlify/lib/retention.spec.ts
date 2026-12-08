import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DAY_MS } from './rate-limit';
import { selectExpired } from './retention';

const NOW = Date.UTC(2025, 5, 15, 12);
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');

/** **Validates: Requirements 12.6** */
describe('selectExpired', () => {
  it('selecciona exactamente las claves diarias más antiguas que la retención', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 120 }), { maxLength: 30 }),
        fc.integer({ min: 1, max: 90 }),
        (ages, days) => {
          const keys = ages.map((a, i) => `samples/${dayKey(NOW - a * DAY_MS)}/${i}`);
          const expected = keys.filter((_, i) => NOW - Date.UTC(2025, 5, 15 - ages[i]!) > days * DAY_MS);
          expect(selectExpired(keys, NOW, { days })).toEqual(expected);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('soporta cuota, contadores diarios, métricas y ventanas cortas', () => {
    const old = dayKey(NOW - 10 * DAY_MS);
    const window = 300;
    const oldWindow = Math.floor((NOW - 10 * DAY_MS) / (window * 1000));
    const freshWindow = Math.floor(NOW / (window * 1000));
    const keys = [old, `d/h/${old}`, `${old}/requests`, `s/h/${oldWindow}`, `s/h/${freshWindow}`, dayKey(NOW)];
    expect(selectExpired(keys, NOW, { days: 2, windowSecondsByPrefix: { s: window } })).toEqual(keys.slice(0, 4));
  });
  it('soporta los prefijos fs, fd y status con su propia ventana', () => {
    const old = dayKey(NOW - 10 * DAY_MS);
    const win = { s: 300, fs: 300, status: 300 };
    const n = (ms: number) => Math.floor(ms / 300_000);
    const keys = [
      `fs/h/${n(NOW - 10 * DAY_MS)}`,
      `status/h/${n(NOW - 10 * DAY_MS)}`,
      `fd/h/${old}`,
      `fs/h/${n(NOW)}`,
      `status/h/${n(NOW)}`,
      `fd/h/${dayKey(NOW)}`
    ];
    expect(selectExpired(keys, NOW, { days: 2, windowSecondsByPrefix: win })).toEqual(keys.slice(0, 3));
    // Prefijo sin ventana conocida: no se selecciona.
    expect(selectExpired([keys[0]!], NOW, { days: 2, windowSecondsByPrefix: { s: 300 } })).toEqual([]);
  });

  it('ignora claves sin fecha, fechas imposibles y ventanas sin duración', () => {
    expect(selectExpired(['kill-switch', 'samples/20250230/x', 's/h/1'], NOW, { days: 1 })).toEqual([]);
  });
});
