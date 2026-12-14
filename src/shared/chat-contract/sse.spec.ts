import * as fc from 'fast-check';
import { encodeEvent, SseParser } from './sse';
import type { StreamErrorCode, StreamEvent } from './types';

const NUM_RUNS = 100;

const text = fc.string({ unit: 'binary', maxLength: 40 });
const shortText = fc.string({ maxLength: 20 });
const errorCode = fc.constantFrom<StreamErrorCode>('RATE_LIMIT', 'UPSTREAM', 'INVALID', 'FORBIDDEN', 'BLOCKED');

const streamEvent: fc.Arbitrary<StreamEvent> = fc.oneof(
  text.map((t): StreamEvent => ({ type: 'token', data: { t } })),
  shortText.map((url): StreamEvent => ({ type: 'action', data: { name: 'show_cv', args: { url } } })),
  fc
    .tuple(shortText, shortText)
    .map(([id, url]): StreamEvent => ({ type: 'action', data: { name: 'show_project', args: { id, url } } })),
  fc.tuple(shortText, shortText, shortText).map(([email, linkedin, github]): StreamEvent => ({
    type: 'action',
    data: { name: 'show_contact', args: { email, linkedin, github } }
  })),
  fc.tuple(shortText, shortText).map(([codingChallenges, hackerrank]): StreamEvent => ({
    type: 'action',
    data: { name: 'show_learning', args: { codingChallenges, hackerrank } }
  })),
  fc.constant<StreamEvent>({ type: 'action', data: { name: 'show_recommendations', args: {} } }),
  fc.constant<StreamEvent>({ type: 'done', data: {} }),
  fc.nat({ max: 1000 }).map((remaining): StreamEvent => ({ type: 'done', data: { remaining } })),
  errorCode.map((code): StreamEvent => ({ type: 'error', data: { code } }))
);

const events = fc.array(streamEvent, { maxLength: 12 });
const cuts = fc.array(fc.nat(), { maxLength: 30 });

/** Parte `input` en fragmentos usando posiciones arbitrarias (pueden repetirse, dando fragmentos vacíos). */
function split(input: string, rawCuts: readonly number[]): string[] {
  const points = rawCuts.map((c) => c % (input.length + 1)).sort((a, b) => a - b);
  const chunks: string[] = [];
  let prev = 0;
  for (const p of points) {
    chunks.push(input.slice(prev, p));
    prev = p;
  }
  chunks.push(input.slice(prev));
  return chunks;
}

function parseAll(chunks: readonly string[]): StreamEvent[] {
  const parser = new SseParser();
  return chunks.flatMap((chunk) => parser.push(chunk));
}

describe('SseParser', () => {
  // Feature: portfolio-ai-assistant, Property 5: Ida y vuelta de SSE con fragmentación arbitraria
  it('Property 5: reproduce la misma secuencia de eventos con cualquier fragmentación (Validates: Requirements 4.8, 4.9, 4.14)', () => {
    fc.assert(
      fc.property(events, cuts, (sent, rawCuts) => {
        const encoded = sent.map(encodeEvent).join('');
        expect(parseAll(split(encoded, rawCuts))).toEqual(sent);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('Property 5: los eventos recibidos solo tienen tipos token, action, done o error', () => {
    fc.assert(
      fc.property(events, cuts, (sent, rawCuts) => {
        const received = parseAll(split(sent.map(encodeEvent).join(''), rawCuts));
        for (const e of received) {
          expect(['token', 'action', 'done', 'error']).toContain(e.type);
        }
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('acepta terminadores \\r\\n y \\r con cualquier fragmentación', () => {
    fc.assert(
      fc.property(events, cuts, fc.constantFrom('\r\n', '\r'), (sent, rawCuts, eol) => {
        const encoded = sent.map(encodeEvent).join('').replace(/\n/g, eol);
        // Con `\r` suelto, el último `\r` queda retenido hasta recibir más datos: se vacía con un carácter extra.
        const parser = new SseParser();
        const all = split(encoded, rawCuts).flatMap((c) => parser.push(c));
        expect([...all, ...parser.push('x')]).toEqual(sent);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('ignora líneas de comentario entre eventos y dentro de ellos', () => {
    fc.assert(
      fc.property(events, cuts, shortText, (sent, rawCuts, comment) => {
        const safe = comment.replace(/[\r\n]/g, ' ');
        const encoded = sent
          // Función de reemplazo: con un string, `$&`, `$'` o `` $` `` del comentario se expandirían.
          .map((e) => `: ${safe}\n${encodeEvent(e).replace('\ndata:', () => `\n:${safe}\ndata:`)}`)
          .join('');
        expect(parseAll(split(encoded, rawCuts))).toEqual(sent);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it("comentarios con patrones especiales de replace ($&, $', $`) no alteran los eventos", () => {
    const sent: StreamEvent[] = [{ type: 'token', data: { t: 'hola' } }];
    for (const safe of ['$&', "$'", '$`', '$$']) {
      const encoded = sent
        .map((e) => `: ${safe}\n${encodeEvent(e).replace('\ndata:', () => `\n:${safe}\ndata:`)}`)
        .join('');
      expect(parseAll([encoded])).toEqual(sent);
    }
  });

  it('descarta JSON inválido y continúa con los eventos siguientes', () => {
    fc.assert(
      fc.property(events, cuts, (sent, rawCuts) => {
        const bad = 'event: token\ndata: {no es json\n\n';
        const encoded = bad + sent.map((e) => bad + encodeEvent(e)).join('');
        expect(parseAll(split(encoded, rawCuts))).toEqual(sent);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('descarta eventos desconocidos y datos que no cumplen el contrato', () => {
    const invalid = [
      'event: ping\ndata: {"t":"x"}\n\n',
      'event: token\ndata: {"t":5}\n\n',
      'event: token\ndata: [1]\n\n',
      'event: action\ndata: {"name":"show_other","args":{}}\n\n',
      'event: action\ndata: {"name":"show_cv","args":{}}\n\n',
      'event: error\ndata: {"code":"NOPE"}\n\n',
      'event: done\ndata: {"remaining":"1"}\n\n',
      'data: {"t":"x"}\n\n',
      'event: token\n\n'
    ];
    fc.assert(
      fc.property(events, cuts, (sent, rawCuts) => {
        const encoded = invalid.join('') + sent.map(encodeEvent).join('');
        expect(parseAll(split(encoded, rawCuts))).toEqual(sent);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('no emite un evento hasta recibir la línea en blanco final', () => {
    const parser = new SseParser();
    expect(parser.push('event: token\ndata: {"t":"hola"}\n')).toEqual([]);
    expect(parser.push('\n')).toEqual([{ type: 'token', data: { t: 'hola' } }]);
  });

  it('contrato: lo que serializa encodeEvent del servidor lo lee el SseParser del cliente', () => {
    const sent: StreamEvent[] = [
      { type: 'token', data: { t: 'Hola ñ 😀\n"línea"' } },
      { type: 'action', data: { name: 'show_cv', args: { url: 'https://example.com/cv.pdf' } } },
      { type: 'done', data: { remaining: 3 } },
      { type: 'error', data: { code: 'BLOCKED' } }
    ];
    expect(sent.map((e) => encodeEvent(e)).join('')).toContain('event: token\ndata: {"t":');
    expect(parseAll([sent.map(encodeEvent).join('')])).toEqual(sent);
  });
});
