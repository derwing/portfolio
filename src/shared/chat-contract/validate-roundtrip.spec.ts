import * as fc from 'fast-check';
import { CHAT_LIMITS, type ChatMessageDto, type ChatRequest } from './types';
import { validateChatRequest } from './validate';

const textArb = fc.oneof(
  fc.string({ minLength: 1, maxLength: CHAT_LIMITS.maxTextLength }),
  fc.string({ unit: 'binary', minLength: 1, maxLength: CHAT_LIMITS.maxTextLength }),
  fc.constant('x'.repeat(CHAT_LIMITS.maxTextLength))
);

const messageArb = (role: ChatMessageDto['role']): fc.Arbitrary<ChatMessageDto> =>
  textArb.map((text) => ({ role, text }));

const anyMessageArb = fc.constantFrom<ChatMessageDto['role']>('user', 'model').chain(messageArb);

const chatRequestArb: fc.Arbitrary<ChatRequest> = fc
  .tuple(
    fc.array(anyMessageArb, { maxLength: CHAT_LIMITS.maxMessages - 1 }),
    messageArb('user'),
    fc.option(fc.constantFrom<'es' | 'en'>('es', 'en'), { nil: undefined })
  )
  .map(([history, last, lang]) => {
    const messages = [...history, last];
    return lang === undefined ? { messages } : { messages, lang };
  });

describe('validateChatRequest ida y vuelta', () => {
  // Feature: portfolio-ai-assistant, Property 1: Ida y vuelta del Chat_Request
  // **Validates: Requirements 6.12**
  it('acepta y conserva todo Chat_Request válido tras JSON.parse(JSON.stringify(x))', () => {
    fc.assert(
      fc.property(chatRequestArb, (req) => {
        const result = validateChatRequest(JSON.parse(JSON.stringify(req)));
        expect(result.ok).toBeTrue();
        if (result.ok) {
          expect(result.value).toEqual(req);
        }
      }),
      { numRuns: 200 }
    );
  });
});
