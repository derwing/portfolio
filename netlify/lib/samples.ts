import { randomUUID } from 'node:crypto';
import type { ChatLang, ChatMessageDto } from '../../src/shared/chat-contract/types';
import { utcDayKey } from './guard';

/**
 * Question_Sample (Req 12): muestra anónima de la última pregunta del visitante.
 * Contiene solo `text`, `lang` y `ts`: nunca IP, hash, cabeceras ni identificador del visitante.
 */

export const SAMPLE_TEXT_MAX = 500;

export interface QuestionSample {
  readonly text: string;
  readonly lang: ChatLang;
  /** ISO 8601 UTC. */
  readonly ts: string;
}

/** `true` si `random < rate`. Con `rate = 0` nunca, con `rate = 1` siempre (random está en [0, 1)). */
export function shouldSample(rate: number, random: number): boolean {
  return random < rate;
}

/** Última pregunta del usuario, truncada a 500 caracteres. `null` si no hay ninguna con texto. */
export function buildQuestionSample(
  messages: readonly Pick<ChatMessageDto, 'role' | 'text'>[],
  lang: ChatLang,
  nowMs: number
): QuestionSample | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message?.role === 'user') {
      const text = Array.from(message.text).slice(0, SAMPLE_TEXT_MAX).join('');
      return { text, lang, ts: new Date(nowMs).toISOString() };
    }
  }
  return null;
}

/** Clave `samples/{yyyymmdd}/{uuid}`. */
export function sampleKey(nowMs: number, uuid: string = randomUUID()): string {
  return `samples/${utcDayKey(nowMs)}/${uuid}`;
}
