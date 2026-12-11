import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildKnowledgeGap, csvCell, gapKey, gapTopic, gapsToCsv, isKnowledgeGap, type KnowledgeGap } from './gaps';

const NOW = Date.UTC(2025, 0, 15, 12);

describe('gaps', () => {
  it('construye el registro con la última pregunta del usuario, truncada y sin saltos de línea', () => {
    const gap = buildKnowledgeGap(
      [
        { role: 'user', text: 'primera' },
        { role: 'model', text: 'respuesta' },
        { role: 'user', text: `línea 1\nlínea 2 ${'x'.repeat(600)}` }
      ],
      'es',
      'tema',
      'respuesta del asistente',
      NOW
    );
    expect(gap?.question.startsWith('línea 1 línea 2')).toBe(true);
    expect(gap?.question.length).toBe(500);
    expect(gap).toMatchObject({ lang: 'es', topic: 'tema', answer: 'respuesta del asistente' });
    expect(isKnowledgeGap(gap)).toBe(true);
  });

  it('sin pregunta del usuario no hay registro', () => {
    expect(buildKnowledgeGap([{ role: 'model', text: 'x' }], 'en', 't', 'a', NOW)).toBeNull();
  });

  it('gapTopic solo acepta texto y lo acota', () => {
    expect(gapTopic({ topic: '  logros\n en AidPass ' })).toBe('logros en AidPass');
    expect(gapTopic({ topic: 42 })).toBe('');
    expect(gapTopic(null)).toBe('');
    expect(gapTopic({ topic: 'a'.repeat(300) }).length).toBe(120);
  });

  it('la clave empieza por la fecha UTC', () => {
    expect(gapKey(NOW, 'abc')).toBe('20250115/abc');
  });

  it('las celdas CSV neutralizan fórmulas y escapan comillas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe(`"'+1"`);
    expect(csvCell('-1')).toBe(`"'-1"`);
    expect(csvCell('@SUM')).toBe(`"'@SUM"`);
    expect(csvCell('hola, "mundo"')).toBe(`"hola, ""mundo"""`);
  });

  it('el CSV tiene cabecera, BOM y filas ordenadas por fecha', () => {
    const a: KnowledgeGap = { ts: '2025-01-02T00:00:00.000Z', lang: 'es', question: 'b', topic: 't', answer: 'r' };
    const b: KnowledgeGap = { ...a, ts: '2025-01-01T00:00:00.000Z', question: 'a' };
    const csv = gapsToCsv([a, b]);
    expect(csv.startsWith('\uFEFF"fecha","idioma","pregunta","tema_faltante","respuesta"\r\n')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"a"');
  });

  it('ninguna celda del CSV puede empezar por un carácter de fórmula', () => {
    fc.assert(
      fc.property(fc.string(), (value) => {
        const inner = csvCell(value).slice(1, -1);
        expect(/^[=+\-@\t\r]/.test(inner)).toBe(false);
      }),
      { numRuns: 200 }
    );
  });
});
