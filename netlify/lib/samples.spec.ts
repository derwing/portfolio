import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildQuestionSample, sampleKey, shouldSample } from './samples';

/** **Validates: Requirements 12.2, 12.4, 12.5** */
describe('samples', () => {
  it('shouldSample: nunca con rate 0 y siempre con rate 1', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (r) => {
        expect(shouldSample(0, r)).toBe(false);
        expect(shouldSample(1, r)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('buildQuestionSample: solo la última pregunta, máx. 500 y solo text/lang/ts', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 1200 }), fc.constantFrom('es', 'en'), (text, lang) => {
        const sample = buildQuestionSample(
          [
            { role: 'user', text: 'primera' },
            { role: 'model', text: 'respuesta' },
            { role: 'user', text }
          ],
          lang,
          Date.UTC(2025, 0, 2)
        );
        expect(sample).not.toBeNull();
        expect(Array.from(sample!.text).length).toBeLessThanOrEqual(500);
        expect(text.startsWith(sample!.text)).toBe(true);
        expect(Object.keys(sample!).sort()).toEqual(['lang', 'text', 'ts']);
      }),
      { numRuns: 100 }
    );
  });

  it('devuelve null sin mensajes de usuario', () => {
    expect(buildQuestionSample([{ role: 'model', text: 'hola' }], 'es', 0)).toBeNull();
  });

  it('sampleKey tiene la forma samples/{yyyymmdd}/{uuid}', () => {
    expect(sampleKey(Date.UTC(2025, 0, 2), 'abc')).toBe('samples/20250102/abc');
    expect(sampleKey(Date.UTC(2025, 0, 2))).toMatch(/^samples\/20250102\/[0-9a-f-]{36}$/);
  });
});
