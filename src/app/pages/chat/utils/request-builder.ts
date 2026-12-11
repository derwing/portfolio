import { CHAT_LIMITS, type ChatMessageDto } from '../../../../shared/chat-contract';

/**
 * Construye los mensajes del Chat_Request: los últimos 12 del historial, que debe
 * terminar en un mensaje `user`. Descarta respuestas `model` vacías (el validador
 * las rechaza) y recorta las respuestas `model` a 500 caracteres. Si el historial
 * no termina en `user`, devuelve una lista vacía.
 */
export function buildRequestMessages(history: readonly ChatMessageDto[]): ChatMessageDto[] {
  const usable = history.filter((m) => m.role === 'user' || m.text.trim() !== '');
  if (usable.length === 0 || usable[usable.length - 1]?.role !== 'user') {
    return [];
  }
  return usable
    .slice(-CHAT_LIMITS.maxMessages)
    .map((m) => ({ role: m.role, text: m.text.slice(0, CHAT_LIMITS.maxTextLength) }));
}

/** El texto se puede enviar si no está vacío (tras `trim`) y mide como máximo 500 caracteres. */
export function canSend(text: string): boolean {
  return text.trim().length > 0 && text.length <= CHAT_LIMITS.maxTextLength;
}
