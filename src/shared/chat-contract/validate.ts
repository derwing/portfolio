import {
  CHAT_LIMITS,
  type ChatLang,
  type ChatMessageDto,
  type ChatRequest,
  type ChatRole,
  type FeedbackRequest,
  type ValidationResult
} from './types';

const INVALID = { ok: false, code: 'INVALID' } as const;

const ROLES: readonly string[] = ['user', 'model'];
const LANGS: readonly string[] = ['es', 'en'];
const VOTES: readonly string[] = ['up', 'down'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasOnlyKeys(obj: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(obj).every((key) => allowed.includes(key));
}

function parseMessage(value: unknown): ChatMessageDto | null {
  if (!isPlainObject(value) || !hasOnlyKeys(value, ['role', 'text'])) {
    return null;
  }
  const { role, text } = value;
  if (typeof role !== 'string' || !ROLES.includes(role)) {
    return null;
  }
  if (typeof text !== 'string' || text.length === 0 || text.length > CHAT_LIMITS.maxTextLength) {
    return null;
  }
  return { role: role as ChatRole, text };
}

export function validateChatRequest(input: unknown): ValidationResult<ChatRequest> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, ['messages', 'lang'])) {
    return INVALID;
  }
  const { messages, lang } = input;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > CHAT_LIMITS.maxMessages) {
    return INVALID;
  }
  const parsed: ChatMessageDto[] = [];
  for (const item of messages as unknown[]) {
    const message = parseMessage(item);
    if (message === null) {
      return INVALID;
    }
    parsed.push(message);
  }
  if (parsed.at(-1)?.role !== 'user') {
    return INVALID;
  }
  if ('lang' in input) {
    if (typeof lang !== 'string' || !LANGS.includes(lang)) {
      return INVALID;
    }
    return { ok: true, value: { messages: parsed, lang: lang as ChatLang } };
  }
  return { ok: true, value: { messages: parsed } };
}

export function validateFeedback(input: unknown): ValidationResult<FeedbackRequest> {
  if (!isPlainObject(input) || !hasOnlyKeys(input, ['vote'])) {
    return INVALID;
  }
  const { vote } = input;
  if (typeof vote !== 'string' || !VOTES.includes(vote)) {
    return INVALID;
  }
  return { ok: true, value: { vote: vote as FeedbackRequest['vote'] } };
}
