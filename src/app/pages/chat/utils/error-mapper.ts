import type { PreStreamErrorCode, StreamErrorCode } from '../../../../shared/chat-contract';
import type { ChatErrorKind, ChatErrorView } from '../models/chat-view.models';

const WITH_CLASSIC_LINK: ReadonlySet<ChatErrorKind> = new Set<ChatErrorKind>([
  'unavailable',
  'disabled',
  'cap-reached',
  'forbidden',
  'network',
  'upstream'
]);

const CODE_TO_KIND: Readonly<Record<PreStreamErrorCode | StreamErrorCode, ChatErrorKind>> = {
  INVALID: 'invalid',
  FORBIDDEN: 'forbidden',
  METHOD_NOT_ALLOWED: 'invalid',
  PAYLOAD_TOO_LARGE: 'invalid',
  RATE_LIMIT: 'rate-limit',
  CHAT_DISABLED: 'disabled',
  CAP_REACHED: 'cap-reached',
  UNAVAILABLE: 'unavailable',
  UPSTREAM: 'upstream',
  BLOCKED: 'blocked'
};

const STATUS_TO_KIND: Readonly<Record<number, ChatErrorKind>> = {
  400: 'invalid',
  403: 'forbidden',
  405: 'invalid',
  413: 'invalid',
  429: 'rate-limit',
  503: 'unavailable'
};

function toView(kind: ChatErrorKind, retryAfterSeconds?: number): ChatErrorView {
  const view: ChatErrorView = { kind, showClassicLink: WITH_CLASSIC_LINK.has(kind) };
  if (kind === 'rate-limit' && retryAfterSeconds !== undefined && retryAfterSeconds > 0) {
    return { ...view, retryAfterSeconds: Math.ceil(retryAfterSeconds) };
  }
  return view;
}

/**
 * Error previo al stream. El código del cuerpo tiene prioridad sobre el status
 * (p. ej. 503 con CHAT_DISABLED); los status desconocidos se tratan como no disponible.
 */
export function mapHttpError(status: number, code?: string, retryAfterSeconds?: number): ChatErrorView {
  const fromCode =
    code !== undefined && Object.hasOwn(CODE_TO_KIND, code)
      ? CODE_TO_KIND[code as PreStreamErrorCode | StreamErrorCode]
      : undefined;
  return toView(fromCode ?? STATUS_TO_KIND[status] ?? 'unavailable', retryAfterSeconds);
}

/** Evento `error` recibido dentro del stream (incluido BLOCKED). */
export function mapStreamError(code: StreamErrorCode): ChatErrorView {
  return toView(CODE_TO_KIND[code]);
}

/** Fallo de red antes de recibir respuesta. */
export function networkError(): ChatErrorView {
  return toView('network');
}

/** El stream se cortó sin evento terminal. */
export function interruptedError(): ChatErrorView {
  return toView('interrupted');
}

/** Clave i18n del mensaje: `chat.errors.rate-limit-wait` si hay espera conocida. */
export function errorI18nKey(view: ChatErrorView): string {
  return view.kind === 'rate-limit' && view.retryAfterSeconds !== undefined
    ? 'chat.errors.rate-limit-wait'
    : `chat.errors.${view.kind}`;
}
