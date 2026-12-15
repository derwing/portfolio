import { describe, expect, it } from 'vitest';
import { isQuestionSample, samplesToCsv } from './samples-export';
describe('samples-export', () => {
  it('valida la forma del registro', () => {
    expect(isQuestionSample({ text: 'hola', lang: 'es', ts: '2025-01-01T00:00:00.000Z' })).toBe(true);
    expect(isQuestionSample({ text: 'hola', lang: 'fr', ts: 'x' })).toBe(false);
    expect(isQuestionSample({ text: 1, lang: 'en', ts: 'x' })).toBe(false);
    expect(isQuestionSample(null)).toBe(false);
  });
  it('genera CSV ordenado, con BOM, sin campos extra y protegido contra fórmulas', () => {
    const csv = samplesToCsv([
      { text: '=HYPERLINK("x")', lang: 'en', ts: '2025-01-02T00:00:00.000Z' },
      { text: 'dónde, "vives"', lang: 'es', ts: '2025-01-01T00:00:00.000Z' }
    ]);
    const lines = csv.slice(1).split('\r\n');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(lines[0]).toBe('"fecha","idioma","pregunta"');
    expect(lines[1]).toBe('"2025-01-01T00:00:00.000Z","es","dónde, ""vives"""');
    expect(lines[2]).toBe('"2025-01-02T00:00:00.000Z","en","\'=HYPERLINK(""x"")"');
  });
});
