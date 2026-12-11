import * as fc from 'fast-check';
import { CHAT_LIMITS } from './types';
import { validateChatRequest } from './validate';

const NUM_RUNS = 200;

/** Predicado de referencia del contrato, independiente del validador. */
function isConformingRequest(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj);
  if (keys.some((k) => k !== 'messages' && k !== 'lang')) {
    return false;
  }
  const messages = obj['messages'];
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) {
    return false;
  }
  const messagesOk = messages.every((m: unknown) => {
    if (typeof m !== 'object' || m === null || Array.isArray(m)) {
      return false;
    }
    const msg = m as Record<string, unknown>;
    const msgKeys = Object.keys(msg);
    return (
      msgKeys.length === 2 &&
      msgKeys.every((k) => k === 'role' || k === 'text') &&
      (msg['role'] === 'user' || msg['role'] === 'model') &&
      typeof msg['text'] === 'string' &&
      msg['text'].length >= 1 &&
      msg['text'].length <= 500
    );
  });
  if (!messagesOk) {
    return false;
  }
  if ((messages[messages.length - 1] as { role: string }).role !== 'user') {
    return false;
  }
  if (keys.includes('lang') && obj['lang'] !== 'es' && obj['lang'] !== 'en') {
    return false;
  }
  return true;
}

const textArb = fc.oneof(
  { weight: 6, arbitrary: fc.string({ minLength: 1, maxLength: 20 }) },
  { weight: 1, arbitrary: fc.constant('') },
  { weight: 1, arbitrary: fc.string({ minLength: 499, maxLength: 502 }) },
  { weight: 1, arbitrary: fc.integer() }
);

const roleArb = fc.oneof(
  { weight: 6, arbitrary: fc.constantFrom('user', 'model') },
  { weight: 1, arbitrary: fc.constantFrom('system', 'assistant', 'USER', '') },
  { weight: 1, arbitrary: fc.integer() }
);

const messageArb: fc.Arbitrary<unknown> = fc.oneof(
  {
    weight: 8,
    arbitrary: fc.record({ role: roleArb, text: textArb })
  },
  { weight: 1, arbitrary: fc.record({ role: roleArb, content: textArb }) },
  { weight: 1, arbitrary: fc.record({ role: roleArb, text: textArb, extra: fc.boolean() }) },
  { weight: 1, arbitrary: fc.record({ role: roleArb }) },
  { weight: 1, arbitrary: fc.constantFrom(null, 'texto', 7, [], undefined) }
);

const langArb = fc.oneof(
  fc.constantFrom('es', 'en'),
  fc.constantFrom('fr', 'ES', '', 'es-CO'),
  fc.constantFrom(null, 1, undefined, true)
);

/** Mayoría de requests casi válidos, con mutaciones puntuales. */
const requestArb: fc.Arbitrary<unknown> = fc.oneof(
  {
    weight: 10,
    arbitrary: fc.record(
      { messages: fc.array(messageArb, { maxLength: 14 }), lang: langArb },
      { requiredKeys: ['messages'] }
    )
  },
  {
    weight: 2,
    arbitrary: fc.record(
      { messages: fc.array(messageArb, { maxLength: 14 }), lang: langArb, extra: fc.string() },
      { requiredKeys: ['messages', 'extra'] }
    )
  },
  { weight: 1, arbitrary: fc.record({ lang: langArb }, { requiredKeys: ['lang'] }) },
  { weight: 1, arbitrary: fc.jsonValue() },
  { weight: 1, arbitrary: fc.constantFrom(null, undefined, 'x', 0, []) }
);

/** Requests conformes por construcción, para asegurar que la rama `ok: true` se ejercita. */
const conformingArb = fc
  .tuple(
    fc.array(
      fc.record({
        role: fc.constantFrom('user', 'model'),
        text: fc.string({ minLength: 1, maxLength: CHAT_LIMITS.maxTextLength })
      }),
      { minLength: 0, maxLength: CHAT_LIMITS.maxMessages - 1 }
    ),
    fc.string({ minLength: 1, maxLength: CHAT_LIMITS.maxTextLength }),
    fc.constantFrom('es', 'en', undefined)
  )
  .map(([head, lastText, lang]) => {
    const messages = [...head, { role: 'user', text: lastText }];
    return lang === undefined ? { messages } : { messages, lang };
  });

const userMsg = (text = 'hola'): { role: string; text: string } => ({ role: 'user', text });

describe('validateChatRequest', () => {
  describe('ejemplos', () => {
    it('acepta un request mínimo válido', () => {
      const result = validateChatRequest({ messages: [userMsg()] });
      expect(result).toEqual({
        ok: true,
        value: { messages: [{ role: 'user', text: 'hola' }] }
      });
    });

    it('acepta exactamente 500 caracteres y rechaza 501', () => {
      expect(validateChatRequest({ messages: [userMsg('a'.repeat(500))] }).ok).toBeTrue();
      expect(validateChatRequest({ messages: [userMsg('a'.repeat(501))] })).toEqual({
        ok: false,
        code: 'INVALID'
      });
    });

    it('rechaza un texto de 5 000 caracteres', () => {
      expect(validateChatRequest({ messages: [userMsg('a'.repeat(5000))] })).toEqual({
        ok: false,
        code: 'INVALID'
      });
    });

    it('rechaza `content` en lugar de `text`', () => {
      expect(validateChatRequest({ messages: [{ role: 'user', content: 'hola' }] })).toEqual({
        ok: false,
        code: 'INVALID'
      });
    });

    it('rechaza `content` junto a `text`', () => {
      expect(validateChatRequest({ messages: [{ role: 'user', text: 'hola', content: 'x' }] }).ok).toBeFalse();
    });

    it('acepta 12 mensajes y rechaza 13', () => {
      const build = (n: number): unknown[] =>
        Array.from({ length: n }, (_, i) => ({ role: i % 2 === 0 ? 'model' : 'user', text: 'x' }));
      // 12 mensajes: el último (índice 11) es `user`
      expect(validateChatRequest({ messages: build(12) }).ok).toBeTrue();
      // 13 mensajes: el último sería `model`; se fuerza `user` para aislar el límite
      const thirteen = [...build(12), userMsg()];
      expect(validateChatRequest({ messages: thirteen })).toEqual({
        ok: false,
        code: 'INVALID'
      });
    });

    it('rechaza una lista vacía', () => {
      expect(validateChatRequest({ messages: [] }).ok).toBeFalse();
    });

    it('rechaza cuando el último mensaje es `model`', () => {
      expect(validateChatRequest({ messages: [userMsg(), { role: 'model', text: 'respuesta' }] })).toEqual({
        ok: false,
        code: 'INVALID'
      });
    });

    it('rechaza un `lang` inválido y acepta es/en', () => {
      expect(validateChatRequest({ messages: [userMsg()], lang: 'fr' })).toEqual({
        ok: false,
        code: 'INVALID'
      });
      expect(validateChatRequest({ messages: [userMsg()], lang: undefined }).ok).toBeFalse();
      expect(validateChatRequest({ messages: [userMsg()], lang: 'es' }).ok).toBeTrue();
      expect(validateChatRequest({ messages: [userMsg()], lang: 'en' }).ok).toBeTrue();
    });

    it('rechaza roles inválidos, texto vacío y campos extra', () => {
      expect(validateChatRequest({ messages: [{ role: 'system', text: 'x' }] }).ok).toBeFalse();
      expect(validateChatRequest({ messages: [userMsg('')] }).ok).toBeFalse();
      expect(validateChatRequest({ messages: [userMsg()], extra: 1 }).ok).toBeFalse();
    });

    it('rechaza valores que no son objetos', () => {
      for (const value of [null, undefined, 'x', 1, [], [userMsg()]]) {
        expect(validateChatRequest(value).ok).toBeFalse();
      }
    });
  });

  describe('Property 2: El validador acepta exactamente los requests conformes', () => {
    /** **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6, 6.13** */
    it('ok:true si y solo si cumple el predicado de referencia; si no, INVALID', () => {
      fc.assert(
        fc.property(requestArb, (input) => {
          const result = validateChatRequest(input);
          const expected = isConformingRequest(input);
          expect(result.ok).toBe(expected);
          if (!result.ok) {
            expect(result).toEqual({ ok: false, code: 'INVALID' });
          }
        }),
        { numRuns: NUM_RUNS }
      );
    });

    /** **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6, 6.13** */
    it('acepta todo request conforme por construcción', () => {
      fc.assert(
        fc.property(conformingArb, (input) => {
          expect(isConformingRequest(input)).toBeTrue();
          const result = validateChatRequest(input);
          expect(result.ok).toBeTrue();
        }),
        { numRuns: NUM_RUNS }
      );
    });
  });
});
