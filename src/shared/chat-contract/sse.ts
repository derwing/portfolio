import type { StreamErrorCode, StreamEvent } from './types';

const ERROR_CODES: readonly StreamErrorCode[] = ['RATE_LIMIT', 'UPSTREAM', 'INVALID', 'FORBIDDEN', 'BLOCKED'];

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

/** Serializa un evento al formato SSE: `event: <tipo>\ndata: <json>\n\n`. */
export function encodeEvent(event: StreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
}

function buildAction(data: JsonObject): StreamEvent | null {
  const args = data['args'];
  if (!isObject(args)) {
    return null;
  }
  switch (data['name']) {
    case 'show_cv': {
      const url = args['url'];
      return isString(url) ? { type: 'action', data: { name: 'show_cv', args: { url } } } : null;
    }
    case 'show_project': {
      const { id, url } = { id: args['id'], url: args['url'] };
      return isString(id) && isString(url)
        ? { type: 'action', data: { name: 'show_project', args: { id, url } } }
        : null;
    }
    case 'show_contact': {
      const email = args['email'];
      const linkedin = args['linkedin'];
      const github = args['github'];
      return isString(email) && isString(linkedin) && isString(github)
        ? { type: 'action', data: { name: 'show_contact', args: { email, linkedin, github } } }
        : null;
    }
    case 'show_learning': {
      const codingChallenges = args['codingChallenges'];
      const hackerrank = args['hackerrank'];
      return isString(codingChallenges) && isString(hackerrank)
        ? { type: 'action', data: { name: 'show_learning', args: { codingChallenges, hackerrank } } }
        : null;
    }
    case 'show_recommendations':
      return { type: 'action', data: { name: 'show_recommendations', args: {} } };
    case 'show_architecture': {
      const url = args['url'];
      return isString(url) ? { type: 'action', data: { name: 'show_architecture', args: { url } } } : null;
    }
    default:
      return null;
  }
}

function buildEvent(type: string, raw: string): StreamEvent | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data)) {
    return null;
  }
  switch (type) {
    case 'token': {
      const t = data['t'];
      return isString(t) ? { type: 'token', data: { t } } : null;
    }
    case 'action':
      return buildAction(data);
    case 'done': {
      const remaining = data['remaining'];
      if (remaining === undefined) {
        return { type: 'done', data: {} };
      }
      return typeof remaining === 'number' && Number.isFinite(remaining) ? { type: 'done', data: { remaining } } : null;
    }
    case 'error': {
      const code = data['code'];
      const known = ERROR_CODES.find((c) => c === code);
      return known ? { type: 'error', data: { code: known } } : null;
    }
    default:
      return null;
  }
}

/**
 * Parser incremental de SSE. `push` acepta fragmentos de texto ya decodificado
 * con cortes arbitrarios y devuelve los eventos completados. Descarta eventos
 * desconocidos, con JSON inválido o con datos que no respetan el contrato.
 */
export class SseParser {
  private buffer = '';
  private eventType = '';
  private dataLines: string[] = [];

  push(chunk: string): StreamEvent[] {
    this.buffer += chunk;
    const events: StreamEvent[] = [];
    let start = 0;
    for (;;) {
      const rest = this.buffer.slice(start);
      const match = /\r\n|\n|\r/.exec(rest);
      if (!match) {
        break;
      }
      // Un `\r` final puede ser la primera mitad de `\r\n`: esperar más datos.
      if (match[0] === '\r' && match.index + 1 === rest.length) {
        break;
      }
      const line = rest.slice(0, match.index);
      start += match.index + match[0].length;
      const event = this.processLine(line);
      if (event) {
        events.push(event);
      }
    }
    this.buffer = this.buffer.slice(start);
    return events;
  }

  private processLine(line: string): StreamEvent | null {
    if (line === '') {
      return this.dispatch();
    }
    if (line.startsWith(':')) {
      return null;
    }
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    if (field === 'event') {
      this.eventType = value;
    } else if (field === 'data') {
      this.dataLines.push(value);
    }
    return null;
  }

  private dispatch(): StreamEvent | null {
    const type = this.eventType;
    const hasData = this.dataLines.length > 0;
    const raw = this.dataLines.join('\n');
    this.eventType = '';
    this.dataLines = [];
    return hasData && type !== '' ? buildEvent(type, raw) : null;
  }
}
