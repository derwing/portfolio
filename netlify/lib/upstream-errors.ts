import type { StreamErrorCode } from '../../src/shared/chat-contract/types';

export type UpstreamErrorCode = Extract<StreamErrorCode, 'UPSTREAM' | 'BLOCKED'>;

const BLOCKED_FINISH_REASONS: ReadonlySet<string> = new Set(['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII']);

/** `finishReason` de seguridad (Req 8.11). */
export function isBlockedFinishReason(finishReason: unknown): boolean {
  return typeof finishReason === 'string' && BLOCKED_FINISH_REASONS.has(finishReason);
}

/** `promptFeedback.blockReason` presente (Req 8.11). */
export function isBlockedPromptFeedback(promptFeedback: unknown): boolean {
  if (typeof promptFeedback !== 'object' || promptFeedback === null) {
    return false;
  }
  const reason = (promptFeedback as { blockReason?: unknown }).blockReason;
  return typeof reason === 'string' && reason !== '';
}

/**
 * Clasifica un fallo de Gemini. Devuelve `BLOCKED` solo si el error trae un
 * bloqueo de seguridad; timeout, abort, HTTP y cualquier otro valor dan `UPSTREAM`.
 * Nunca devuelve ni incluye el mensaje original (Req 8.10).
 */
export function mapUpstreamError(error: unknown): UpstreamErrorCode {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { finishReason?: unknown; promptFeedback?: unknown };
    if (isBlockedFinishReason(candidate.finishReason) || isBlockedPromptFeedback(candidate.promptFeedback)) {
      return 'BLOCKED';
    }
  }
  return 'UPSTREAM';
}
