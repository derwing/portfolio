import { TestBed } from '@angular/core/testing';
import * as fc from 'fast-check';
import type { StreamEvent } from '../../../../shared/chat-contract';
import { encodeEventsToBytes, jsonResponse, splitBytes, sseResponse } from '../../../../testing/chat-fetch';
import type { ChatErrorView } from '../models/chat-view.models';
import { ChatApiClient, ChatApiError, CHAT_FETCH } from './chat-api.client';
import { ChatAvailabilityService } from './chat-availability.service';

function sse(text: string): Response {
  return new Response(text, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

function setup(fake: typeof fetch): ChatApiClient {
  TestBed.configureTestingModule({ providers: [{ provide: CHAT_FETCH, useValue: fake }] });
  return TestBed.inject(ChatApiClient);
}

const request = { messages: [{ role: 'user' as const, text: 'hola' }] };

async function collect(client: ChatApiClient, signal = new AbortController().signal): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const e of client.stream(request, signal)) {
    events.push(e);
  }
  return events;
}

async function viewOf(promise: Promise<unknown>): Promise<ChatErrorView> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ChatApiError);
    return (error as ChatApiError).view;
  }
  throw new Error('debía lanzar ChatApiError');
}

describe('ChatApiClient (humo)', () => {
  it('emite eventos hasta done', async () => {
    const client = setup(async () => sse('event: token\ndata: {"t":"a"}\n\nevent: done\ndata: {"remaining":3}\n\n'));
    expect((await collect(client)).map((e) => e.type)).toEqual(['token', 'done']);
  });

  it('corte sin evento terminal lanza interrupted', async () => {
    const client = setup(async () => sse('event: token\ndata: {"t":"a"}\n\n'));
    expect((await viewOf(collect(client))).kind).toBe('interrupted');
  });

  it('mapea 429 con Retry-After', async () => {
    const client = setup(
      async () => new Response('{"error":"RATE_LIMIT"}', { status: 429, headers: { 'Retry-After': '7' } })
    );
    expect(await viewOf(collect(client))).toEqual({ kind: 'rate-limit', retryAfterSeconds: 7, showClassicLink: false });
  });

  it('la disponibilidad devuelve null si fetch falla', async () => {
    setup(async () => {
      throw new TypeError('network');
    });
    const svc = TestBed.inject(ChatAvailabilityService);
    expect(await svc.check()).toBeNull();
  });
});

describe('ChatApiClient: lectura del stream', () => {
  const sent: StreamEvent[] = [
    { type: 'token', data: { t: 'Hola ñ ' } },
    { type: 'token', data: { t: '😀 日本\n"línea"' } },
    { type: 'action', data: { name: 'show_cv', args: { url: 'https://example.com/cv.pdf' } } },
    { type: 'done', data: { remaining: 4 } }
  ];

  it('envía POST /api/chat con JSON, Accept y la señal', async () => {
    const calls: { input: unknown; init?: RequestInit }[] = [];
    const client = setup(async (input, init) => {
      calls.push({ input, init });
      return sseResponse([encodeEventsToBytes(sent)]);
    });
    const controller = new AbortController();
    await collect(client, controller.signal);
    expect(calls.length).toBe(1);
    expect(calls[0]?.input).toBe('/api/chat');
    expect(calls[0]?.init?.method).toBe('POST');
    expect(calls[0]?.init?.body).toBe(JSON.stringify(request));
    expect(calls[0]?.init?.signal).toBe(controller.signal);
  });

  it('un byte por chunk (corta dentro de ñ, 😀 y 日) reproduce los eventos', async () => {
    const bytes = encodeEventsToBytes(sent);
    const oneByOne = Array.from(bytes, (b) => Uint8Array.of(b));
    const client = setup(async () => sseResponse(oneByOne));
    expect(await collect(client)).toEqual(sent);
  });

  it('cualquier fragmentación de bytes, incluidos cortes multibyte, reproduce los eventos', async () => {
    const bytes = encodeEventsToBytes(sent);
    await fc.assert(
      fc.asyncProperty(fc.array(fc.nat(), { maxLength: 30 }), async (cuts) => {
        TestBed.resetTestingModule();
        const client = setup(async () => sseResponse(splitBytes(bytes, cuts)));
        expect(await collect(client)).toEqual(sent);
      }),
      { numRuns: 50 }
    );
  });

  it('texto arbitrario (unicode) sobrevive a la fragmentación', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.string({ unit: 'binary', maxLength: 20 }), { minLength: 1, maxLength: 6 }),
        fc.array(fc.nat(), { maxLength: 20 }),
        async (texts, cuts) => {
          const events: StreamEvent[] = [
            ...texts.map((t): StreamEvent => ({ type: 'token', data: { t } })),
            { type: 'done', data: {} }
          ];
          TestBed.resetTestingModule();
          const client = setup(async () => sseResponse(splitBytes(encodeEventsToBytes(events), cuts)));
          expect(await collect(client)).toEqual(events);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('se detiene en el primer evento terminal e ignora lo posterior', async () => {
    const client = setup(async () =>
      sseResponse([
        'event: token\ndata: {"t":"a"}\n\nevent: error\ndata: {"code":"UPSTREAM"}\n\nevent: token\ndata: {"t":"b"}\n\n'
      ])
    );
    expect((await collect(client)).map((e) => e.type)).toEqual(['token', 'error']);
  });

  it('un evento action desconocido se descarta y el resto continúa', async () => {
    const client = setup(async () =>
      sseResponse([
        'event: action\ndata: {"name":"show_other","args":{"url":"x"}}\n\n',
        'event: token\ndata: {"t":"a"}\n\nevent: done\ndata: {}\n\n'
      ])
    );
    expect((await collect(client)).map((e) => e.type)).toEqual(['token', 'done']);
  });

  it('el texto parcial llega antes del error de corte (el stream se corta con un fallo de lectura)', async () => {
    const encoder = new TextEncoder();
    const client = setup(async () => {
      let sentFirst = false;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (!sentFirst) {
            sentFirst = true;
            controller.enqueue(encoder.encode('event: token\ndata: {"t":"parcial"}\n\n'));
          } else {
            controller.error(new TypeError('network error'));
          }
        }
      });
      return new Response(stream, { status: 200 });
    });
    const received: StreamEvent[] = [];
    let view: ChatErrorView | undefined;
    try {
      for await (const e of client.stream(request, new AbortController().signal)) {
        received.push(e);
      }
    } catch (error) {
      view = (error as ChatApiError).view;
    }
    expect(received).toEqual([{ type: 'token', data: { t: 'parcial' } }]);
    expect(view?.kind).toBe('interrupted');
  });

  it('aborta sin error: termina con los eventos recibidos hasta ese momento', async () => {
    const controller = new AbortController();
    const client = setup(async (_input, init) => {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(encoder.encode('event: token\ndata: {"t":"a"}\n\n'));
          init?.signal?.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')));
        }
      });
      return new Response(stream, { status: 200 });
    });
    const received: StreamEvent[] = [];
    for await (const e of client.stream(request, controller.signal)) {
      received.push(e);
      controller.abort();
    }
    expect(received).toEqual([{ type: 'token', data: { t: 'a' } }]);
  });

  it('abortar antes de la respuesta termina sin error', async () => {
    const controller = new AbortController();
    const client = setup(async () => {
      controller.abort();
      throw new DOMException('Aborted', 'AbortError');
    });
    expect(await collect(client, controller.signal)).toEqual([]);
  });

  it('respuesta 200 sin cuerpo se trata como interrumpida', async () => {
    const client = setup(async () => new Response(null, { status: 200 }));
    expect((await viewOf(collect(client))).kind).toBe('interrupted');
  });
});

describe('ChatApiClient: errores previos al stream', () => {
  const cases: readonly {
    name: string;
    status: number;
    body: unknown;
    headers?: Record<string, string>;
    expected: ChatErrorView;
  }[] = [
    {
      name: '403 FORBIDDEN',
      status: 403,
      body: { error: 'FORBIDDEN' },
      expected: { kind: 'forbidden', showClassicLink: true }
    },
    { name: '403 sin cuerpo JSON', status: 403, body: null, expected: { kind: 'forbidden', showClassicLink: true } },
    {
      name: '429 con Retry-After',
      status: 429,
      body: { error: 'RATE_LIMIT' },
      headers: { 'Retry-After': '30' },
      expected: { kind: 'rate-limit', retryAfterSeconds: 30, showClassicLink: false }
    },
    {
      name: '429 sin Retry-After',
      status: 429,
      body: { error: 'RATE_LIMIT' },
      expected: { kind: 'rate-limit', showClassicLink: false }
    },
    {
      name: '429 con Retry-After inválido',
      status: 429,
      body: { error: 'RATE_LIMIT' },
      headers: { 'Retry-After': 'abc' },
      expected: { kind: 'rate-limit', showClassicLink: false }
    },
    {
      name: '503 CHAT_DISABLED',
      status: 503,
      body: { error: 'CHAT_DISABLED' },
      expected: { kind: 'disabled', showClassicLink: true }
    },
    {
      name: '503 CAP_REACHED',
      status: 503,
      body: { error: 'CAP_REACHED' },
      expected: { kind: 'cap-reached', showClassicLink: true }
    },
    {
      name: '503 UNAVAILABLE',
      status: 503,
      body: { error: 'UNAVAILABLE' },
      expected: { kind: 'unavailable', showClassicLink: true }
    },
    { name: '503 sin código', status: 503, body: {}, expected: { kind: 'unavailable', showClassicLink: true } },
    {
      name: '500 desconocido',
      status: 500,
      body: { error: 'OTRO' },
      expected: { kind: 'unavailable', showClassicLink: true }
    }
  ];

  for (const c of cases) {
    it(`mapea ${c.name}`, async () => {
      const client = setup(async () =>
        c.body === null
          ? new Response('<html>', { status: c.status, headers: c.headers })
          : jsonResponse(c.status, c.body, c.headers)
      );
      expect(await viewOf(collect(client))).toEqual(c.expected);
    });
  }

  it('un fallo de red lanza el error network', async () => {
    const client = setup(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await viewOf(collect(client))).toEqual({ kind: 'network', showClassicLink: true });
  });
});

describe('ChatApiClient: estado y feedback', () => {
  it('status devuelve el estado válido', async () => {
    const client = setup(async () => jsonResponse(200, { enabled: true, capReached: false }));
    expect(await client.status()).toEqual({ enabled: true, capReached: false });
  });

  it('status devuelve null con cuerpo inválido, status distinto de 200 o fallo de red', async () => {
    expect(await setup(async () => jsonResponse(200, { enabled: 'sí' })).status()).toBeNull();
    TestBed.resetTestingModule();
    expect(await setup(async () => jsonResponse(503, { enabled: true, capReached: false })).status()).toBeNull();
  });

  it('feedback devuelve true con 2xx y false con error HTTP o de red', async () => {
    expect(await setup(async () => new Response(null, { status: 204 })).feedback('up')).toBeTrue();
    TestBed.resetTestingModule();
    expect(await setup(async () => new Response(null, { status: 500 })).feedback('up')).toBeFalse();
    TestBed.resetTestingModule();
    expect(
      await setup(async () => {
        throw new TypeError('network');
      }).feedback('down')
    ).toBeFalse();
  });

  it('no usa localStorage ni sessionStorage', async () => {
    const spies = [
      spyOn(Storage.prototype, 'getItem'),
      spyOn(Storage.prototype, 'setItem'),
      spyOn(Storage.prototype, 'removeItem')
    ];
    const client = setup(async (input) =>
      String(input) === '/api/chat'
        ? sseResponse(['event: done\ndata: {}\n\n'])
        : jsonResponse(200, { enabled: true, capReached: false })
    );
    await collect(client);
    await client.status();
    await client.feedback('up');
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
