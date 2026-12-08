import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { filterKnowledge } from './knowledge-loader';

const NUM_RUNS = 150;
const SECRET = 'SECRETOINTERNO';

const word = fc.stringMatching(/^[a-z]{3,10}$/);
const marker = fc.constantFrom('[COMPLETAR]', '[CONFIRMAR]', '[DECIDIR]');

/** Línea pública con prefijo único, para comprobar que se conserva. */
const publicLine = (id: string) =>
  fc
    .tuple(fc.array(word, { minLength: 1, maxLength: 5 }), fc.option(marker, { nil: undefined }))
    .map(([words, m]) => `${id} ${words.join(' ')}${m ? ` ${m}` : ''}`);

interface Section {
  title: string;
  lines: string[];
}

const section = (index: number) =>
  fc
    .tuple(word, fc.array(fc.nat({ max: 5 }), { minLength: 1, maxLength: 5 }))
    .chain(([title, ids]) =>
      fc
        .tuple(...ids.map((n, j) => publicLine(`pub${index}x${j}x${n}`)))
        .map((lines): Section => ({ title: `## ${index + 1}. ${title}`, lines }))
    );

const usageBlock = fc
  .array(word, { minLength: 0, maxLength: 3 })
  .map((ws) => ['> **Instrucciones de uso**', ...ws.map((w) => `> ${w} ${SECRET}`), '']);

const internalComment = fc
  .array(word, { minLength: 0, maxLength: 3 })
  .map((ws) => ['<!-- internal: ' + SECRET, ...ws.map((w) => `${w} ${SECRET}`), '-->', '']);

const internalQuote = fc
  .array(word, { minLength: 0, maxLength: 3 })
  .map((ws) => [`> [INTERNAL] ${SECRET}`, ...ws.map((w) => `> ${w} ${SECRET}`), '']);

const discrepancies = fc
  .array(word, { minLength: 0, maxLength: 4 })
  .map((ws) => ['## 99. Discrepancias entre fuentes', '', ...ws.map((w) => `- ${w} ${SECRET}`), '']);

const insertion = fc.oneof(usageBlock, internalComment, internalQuote, discrepancies);

const documentArb = fc
  .tuple(
    fc.integer({ min: 1, max: 5 }).chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => section(i)))),
    fc.array(fc.tuple(fc.nat(), insertion), { minLength: 1, maxLength: 6 })
  )
  .map(([sections, inserts]) => {
    const forbidden: Section = {
      title: '## 50. Zona prohibida',
      lines: ['pubforbidden No afirmar temas prohibidos']
    };
    const all = [...sections, forbidden];
    // Los bloques se insertan entre secciones (posiciones arbitrarias).
    const chunks: string[][] = all.map((s) => [s.title, '', ...s.lines, '']);
    for (const [pos, block] of inserts) {
      chunks.splice(pos % (chunks.length + 1), 0, block);
    }
    const publicLines = all.flatMap((s) => [s.title, ...s.lines]);
    return { raw: chunks.flat().join('\n'), publicLines };
  });

describe('filterKnowledge (Property 18: Filtrado del conocimiento)', () => {
  /** **Validates: Requirements 19.13, 19.14, 19.5** */
  it('elimina lo interno, conserva el contenido público y los Pending_Marker', () => {
    fc.assert(
      fc.property(documentArb, ({ raw, publicLines }) => {
        const out = filterKnowledge(raw);
        expect(out).not.toContain(SECRET);
        expect(out).not.toMatch(/Instrucciones de uso/i);
        expect(out).not.toMatch(/Discrepancias/i);
        expect(out).not.toMatch(/<!--|-->|\[INTERNAL\]/i);
        const outLines = new Set(out.split('\n'));
        for (const line of publicLines) {
          expect(outLines.has(line)).toBe(true);
        }
        const count = (s: string) => (s.match(/\[(?:COMPLETAR|CONFIRMAR|DECIDIR)\]/g) ?? []).length;
        expect(count(out)).toBe(count(publicLines.join('\n')));
      }),
      { numRuns: NUM_RUNS }
    );
  });

  /** **Validates: Requirements 19.13, 19.14, 19.5** */
  it('es idempotente', () => {
    fc.assert(
      fc.property(documentArb, ({ raw }) => {
        const once = filterKnowledge(raw);
        expect(filterKnowledge(once)).toBe(once);
      }),
      { numRuns: NUM_RUNS }
    );
  });
});
