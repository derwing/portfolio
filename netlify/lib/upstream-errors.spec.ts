import { describe, expect, it } from 'vitest';
import { isBlockedFinishReason, isBlockedPromptFeedback, mapUpstreamError } from './upstream-errors';

describe('mapUpstreamError', () => {
  it('devuelve UPSTREAM para timeout, abort, HTTP y valores desconocidos', () => {
    expect(mapUpstreamError(new DOMException('timeout', 'TimeoutError'))).toBe('UPSTREAM');
    expect(mapUpstreamError(new DOMException('abort', 'AbortError'))).toBe('UPSTREAM');
    expect(mapUpstreamError(Object.assign(new Error('x'), { status: 429 }))).toBe('UPSTREAM');
    expect(mapUpstreamError('boom')).toBe('UPSTREAM');
    expect(mapUpstreamError(null)).toBe('UPSTREAM');
    expect(mapUpstreamError(undefined)).toBe('UPSTREAM');
  });

  it.each(['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'])(
    'devuelve BLOCKED para finishReason %s',
    (finishReason) => {
      expect(mapUpstreamError({ finishReason })).toBe('BLOCKED');
      expect(isBlockedFinishReason(finishReason)).toBe(true);
    }
  );

  it('devuelve BLOCKED con promptFeedback.blockReason', () => {
    expect(mapUpstreamError({ promptFeedback: { blockReason: 'OTHER' } })).toBe('BLOCKED');
    expect(isBlockedPromptFeedback({ blockReason: 'SAFETY' })).toBe(true);
    expect(isBlockedPromptFeedback({})).toBe(false);
  });

  it('no trata STOP ni MAX_TOKENS como bloqueo', () => {
    expect(isBlockedFinishReason('STOP')).toBe(false);
    expect(mapUpstreamError({ finishReason: 'MAX_TOKENS' })).toBe('UPSTREAM');
  });

  it('no filtra el mensaje original', () => {
    const secret = 'api key AIza-SECRET';
    expect(JSON.stringify(mapUpstreamError(new Error(secret)))).not.toContain(secret);
  });
});
