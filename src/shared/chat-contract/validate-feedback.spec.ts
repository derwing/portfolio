import * as fc from 'fast-check';
import { validateFeedback } from './validate';

const NUM_RUNS = 100;
const INVALID = { ok: false, code: 'INVALID' } as const;

function isValidFeedback(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  const vote = (value as Record<string, unknown>)['vote'];
  return keys.length === 1 && keys[0] === 'vote' && (vote === 'up' || vote === 'down');
}

describe('validateFeedback', () => {
  // Feature: portfolio-ai-assistant, Property 19: Validación de feedback
  // **Validates: Requirements 11.3**
  describe('Property 19: Validación de feedback', () => {
    it('acepta { vote: "up" | "down" } y devuelve el mismo voto', () => {
      fc.assert(
        fc.property(fc.constantFrom('up', 'down'), (vote) => {
          expect(validateFeedback({ vote })).toEqual({ ok: true, value: { vote } });
        }),
        { numRuns: NUM_RUNS }
      );
    });

    it('acepta si y solo si es un objeto con un único campo vote igual a up o down (cualquier JSON)', () => {
      fc.assert(
        fc.property(fc.jsonValue(), (input) => {
          expect(validateFeedback(input).ok).toBe(isValidFeedback(input));
        }),
        { numRuns: NUM_RUNS }
      );
    });

    it('rechaza con INVALID un vote que no es up ni down', () => {
      fc.assert(
        fc.property(
          fc.string().filter((s) => s !== 'up' && s !== 'down'),
          (vote) => {
            expect(validateFeedback({ vote })).toEqual(INVALID);
          }
        ),
        { numRuns: NUM_RUNS }
      );
    });

    it('rechaza con INVALID un vote de tipo distinto de string', () => {
      fc.assert(
        fc.property(
          fc.jsonValue().filter((v) => typeof v !== 'string'),
          (vote) => {
            expect(validateFeedback({ vote })).toEqual(INVALID);
          }
        ),
        { numRuns: NUM_RUNS }
      );
    });

    it('rechaza con INVALID cualquier campo extra junto a un vote válido', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('up', 'down'),
          fc.string().filter((k) => k !== 'vote'),
          fc.jsonValue(),
          (vote, key, extra) => {
            const input = Object.defineProperty({ vote }, key, {
              value: extra,
              enumerable: true,
              configurable: true,
              writable: true
            });
            expect(validateFeedback(input)).toEqual(INVALID);
          }
        ),
        { numRuns: NUM_RUNS }
      );
    });

    it('rechaza con INVALID un objeto sin vote', () => {
      fc.assert(
        fc.property(
          fc.dictionary(
            fc.string().filter((k) => k !== 'vote'),
            fc.jsonValue()
          ),
          (input) => {
            expect(validateFeedback(input)).toEqual(INVALID);
          }
        ),
        { numRuns: NUM_RUNS }
      );
    });

    it('rechaza con INVALID valores que no son objeto', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant(null),
            fc.constant(undefined),
            fc.boolean(),
            fc.double(),
            fc.string(),
            fc.array(fc.jsonValue()),
            fc.constantFrom('up', 'down')
          ),
          (input) => {
            expect(validateFeedback(input)).toEqual(INVALID);
          }
        ),
        { numRuns: NUM_RUNS }
      );
    });

    it('rechaza ejemplos concretos: array con el objeto, mayúsculas y espacios', () => {
      expect(validateFeedback([{ vote: 'up' }])).toEqual(INVALID);
      expect(validateFeedback({ vote: 'UP' })).toEqual(INVALID);
      expect(validateFeedback({ vote: ' up' })).toEqual(INVALID);
      expect(validateFeedback({ vote: 'up', extra: 1 })).toEqual(INVALID);
      expect(validateFeedback({})).toEqual(INVALID);
    });
  });
});
