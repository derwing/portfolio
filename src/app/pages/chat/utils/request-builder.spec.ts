import * as fc from 'fast-check';
import type { ChatMessageDto } from '../../../../shared/chat-contract';
import { mapHttpError, mapStreamError, errorI18nKey } from './error-mapper';
import { buildRequestMessages, canSend } from './request-builder';

const messageArb: fc.Arbitrary<ChatMessageDto> = fc.record({
  role: fc.constantFrom('user' as const, 'model' as const),
  text: fc.string({ minLength: 1, maxLength: 500 }).filter((s) => s.trim() !== '')
});

describe('buildRequestMessages', () => {
  it('Property 3: ventana de 12 como sufijo contiguo que termina en user', () => {
    fc.assert(
      fc.property(
        fc.array(messageArb, { maxLength: 40 }),
        fc.string({ minLength: 1, maxLength: 500 }),
        (history, last) => {
          const full: ChatMessageDto[] = [...history, { role: 'user', text: last }];
          const result = buildRequestMessages(full);
          const expected = full.slice(-12);
          return (
            result.length <= 12 &&
            result[result.length - 1]?.role === 'user' &&
            result.length === expected.length &&
            result.every((m, i) => m.role === expected[i]?.role && m.text === expected[i]?.text)
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it('devuelve vacío si el último no es user y recorta respuestas largas del modelo', () => {
    expect(buildRequestMessages([{ role: 'model', text: 'hola' }])).toEqual([]);
    const result = buildRequestMessages([
      { role: 'user', text: 'a' },
      { role: 'model', text: 'x'.repeat(900) },
      { role: 'user', text: 'b' }
    ]);
    expect(result[1]?.text.length).toBe(500);
  });
});

describe('canSend', () => {
  it('Property 4: no vacío tras trim y como máximo 500 caracteres', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 700 }), (s) => canSend(s) === (s.trim() !== '' && s.length <= 500)),
      { numRuns: 200 }
    );
  });
});

describe('error-mapper', () => {
  it('mapea status y códigos, incluido BLOCKED', () => {
    expect(mapHttpError(429, 'RATE_LIMIT', 30).retryAfterSeconds).toBe(30);
    expect(errorI18nKey(mapHttpError(429, undefined, 30))).toBe('chat.errors.rate-limit-wait');
    expect(mapHttpError(503, 'CHAT_DISABLED').kind).toBe('disabled');
    expect(mapHttpError(503, 'CAP_REACHED').kind).toBe('cap-reached');
    expect(mapHttpError(503).kind).toBe('unavailable');
    expect(mapHttpError(403).kind).toBe('forbidden');
    expect(errorI18nKey(mapStreamError('BLOCKED'))).toBe('chat.errors.blocked');
    expect(mapStreamError('UPSTREAM').kind).toBe('upstream');
  });
});
