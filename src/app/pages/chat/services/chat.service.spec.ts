import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import type { StreamErrorCode } from '../../../../shared/chat-contract';
import {
  encodeEventsToBytes,
  jsonResponse,
  openStreamFetch,
  sseResponse,
  waitUntil
} from '../../../../testing/chat-fetch';
import type { ChatErrorKind, ChatMessage } from '../models/chat-view.models';
import { CHAT_FETCH } from './chat-api.client';
import { applyEvent, ChatService, INITIAL_CHAT_STATE, type ChatState } from './chat.service';

const pending: ChatMessage = { id: 'm1', role: 'model', text: '', status: 'streaming', actions: [] };
const start: ChatState = { ...INITIAL_CHAT_STATE, phase: 'thinking', messages: [pending] };

describe('applyEvent (smoke)', () => {
  it('appends tokens and moves to streaming', () => {
    const next = applyEvent(applyEvent(start, { type: 'token', data: { t: 'Ho' } }), {
      type: 'token',
      data: { t: 'la' }
    });
    expect(next.phase).toBe('streaming');
    expect(next.messages[0]?.text).toBe('Hola');
  });

  it('adds known actions and ignores unknown ones', () => {
    const withCv = applyEvent(start, {
      type: 'action',
      data: { name: 'show_cv', args: { url: 'https://example.com/cv.pdf' } }
    });
    expect(withCv.messages[0]?.actions.length).toBe(1);
    const unknown = { type: 'action', data: { name: 'nope', args: {} } } as unknown as Parameters<typeof applyEvent>[1];
    expect(applyEvent(withCv, unknown)).toBe(withCv);
  });

  it('completes on done and stores remaining', () => {
    const next = applyEvent(start, { type: 'done', data: { remaining: 3 } });
    expect(next.phase).toBe('idle');
    expect(next.remaining).toBe(3);
    expect(next.messages[0]?.status).toBe('complete');
  });

  it('keeps partial text as incomplete on error', () => {
    const partial = applyEvent(start, { type: 'token', data: { t: 'abc' } });
    const next = applyEvent(partial, { type: 'error', data: { code: 'UPSTREAM' } });
    expect(next.phase).toBe('error');
    expect(next.error?.kind).toBe('upstream');
    expect(next.messages[0]).toEqual(jasmine.objectContaining({ text: 'abc', status: 'error' }));
  });

  it('drops the empty answer on error', () => {
    const next = applyEvent(start, { type: 'error', data: { code: 'BLOCKED' } });
    expect(next.messages.length).toBe(0);
    expect(next.error?.kind).toBe('blocked');
  });
});

interface Recorded {
  readonly url: string;
  readonly body: Record<string, unknown> | null;
}

/** Enruta por URL: `chat` atiende cada petición a /api/chat en orden; `feedback` a /api/feedback. */
function setup(handlers: {
  chat?: ((call: number) => Response | Promise<Response>) | undefined;
  feedback?: () => Response | Promise<Response>;
  fetch?: typeof fetch;
}): { service: ChatService; recorded: Recorded[] } {
  const recorded: Recorded[] = [];
  let chatCalls = 0;
  const fake: typeof fetch =
    handlers.fetch ??
    (async (input, init) => {
      const url = String(input);
      recorded.push({
        url,
        body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null
      });
      if (url === '/api/feedback') {
        return handlers.feedback ? handlers.feedback() : new Response(null, { status: 204 });
      }
      return handlers.chat ? handlers.chat(++chatCalls) : sseResponse(['event: done\ndata: {}\n\n']);
    });
  TestBed.configureTestingModule({
    imports: [TranslateModule.forRoot()],
    providers: [{ provide: CHAT_FETCH, useValue: fake }]
  });
  return { service: TestBed.inject(ChatService), recorded };
}

const tokenEvent = (t: string) => `event: token\ndata: ${JSON.stringify({ t })}\n\n`;
const DONE = 'event: done\ndata: {"remaining":2}\n\n';

describe('ChatService', () => {
  it('envía el mensaje, acumula la respuesta y termina con remaining', async () => {
    const { service, recorded } = setup({ chat: () => sseResponse([tokenEvent('Ho'), tokenEvent('la'), DONE]) });
    await service.send('hola');
    expect(service.phase()).toBe('idle');
    expect(service.remaining()).toBe(2);
    expect(service.messages().map((m) => [m.role, m.text, m.status])).toEqual([
      ['user', 'hola', 'complete'],
      ['model', 'Hola', 'complete']
    ]);
    expect(recorded[0]?.body?.['messages']).toEqual([{ role: 'user', text: 'hola' }]);
  });

  it('reconstruye texto multibyte cuando el chunk se corta dentro del carácter', async () => {
    const bytes = encodeEventsToBytes([
      { type: 'token', data: { t: 'ñandú 😀' } },
      { type: 'done', data: {} }
    ]);
    const chunks = Array.from(bytes, (b) => Uint8Array.of(b));
    const { service } = setup({ chat: () => sseResponse(chunks) });
    await service.send('x');
    expect(service.messages()[1]?.text).toBe('ñandú 😀');
  });

  it('ignora un evento action desconocido y conserva el texto', async () => {
    const { service } = setup({
      chat: () =>
        sseResponse([
          tokenEvent('ok'),
          'event: action\ndata: {"name":"show_other","args":{}}\n\n',
          'event: action\ndata: {"name":"show_cv","args":{"url":"https://example.com/cv.pdf"}}\n\n',
          DONE
        ])
    });
    await service.send('cv');
    const last = service.messages()[1];
    expect(last?.text).toBe('ok');
    expect(last?.actions.map((a) => a.name)).toEqual(['show_cv']);
  });

  it('ignora envíos vacíos o con más de 500 caracteres', async () => {
    const { service, recorded } = setup({});
    await service.send('   ');
    await service.send('a'.repeat(501));
    expect(recorded.length).toBe(0);
    expect(service.messages()).toEqual([]);
  });

  describe('corte del stream', () => {
    it('conserva el texto parcial marcado como incompleto y reporta interrupted', async () => {
      const { service } = setup({ chat: () => sseResponse([tokenEvent('parcial')]) });
      await service.send('hola');
      expect(service.phase()).toBe('error');
      expect(service.error()?.kind).toBe('interrupted');
      expect(service.messages()[1]).toEqual(jasmine.objectContaining({ text: 'parcial', status: 'error' }));
    });

    it('sin texto elimina la respuesta vacía', async () => {
      const { service } = setup({ chat: () => sseResponse([]) });
      await service.send('hola');
      expect(service.error()?.kind).toBe('interrupted');
      expect(service.messages().map((m) => m.role)).toEqual(['user']);
    });
  });

  describe('stop', () => {
    it('conserva el texto parcial como abortado y vuelve a idle', async () => {
      const open = openStreamFetch();
      const { service } = setup({ fetch: open.fetch });
      const run = service.send('hola');
      await waitUntil(() => open.signals.length === 1);
      open.push(tokenEvent('Hola '));
      open.push(tokenEvent('ñ'));
      await waitUntil(() => service.messages()[1]?.text === 'Hola ñ');
      expect(service.phase()).toBe('streaming');
      service.stop();
      await run;
      expect(service.phase()).toBe('idle');
      expect(service.error()).toBeNull();
      expect(service.messages()[1]).toEqual(jasmine.objectContaining({ text: 'Hola ñ', status: 'aborted' }));
    });

    it('sin texto recibido elimina la respuesta vacía', async () => {
      const open = openStreamFetch();
      const { service } = setup({ fetch: open.fetch });
      const run = service.send('hola');
      await waitUntil(() => open.signals.length === 1);
      service.stop();
      await run;
      expect(service.phase()).toBe('idle');
      expect(service.messages().map((m) => m.role)).toEqual(['user']);
    });

    it('permite enviar de nuevo tras detener', async () => {
      const open = openStreamFetch();
      let first = true;
      const { service } = setup({
        fetch: async (input, init) => {
          if (first) {
            first = false;
            return open.fetch(input, init);
          }
          return sseResponse([tokenEvent('otra'), DONE]);
        }
      });
      const run = service.send('uno');
      await waitUntil(() => open.signals.length === 1);
      service.stop();
      await run;
      await service.send('dos');
      expect(service.messages().at(-1)).toEqual(jasmine.objectContaining({ text: 'otra', status: 'complete' }));
    });
  });

  describe('regenerate', () => {
    it('reemplaza la última respuesta y reenvía solo el historial hasta el mensaje del usuario', async () => {
      const { service, recorded } = setup({
        chat: (n) => sseResponse([tokenEvent(n === 1 ? 'primera' : 'segunda'), DONE])
      });
      await service.send('hola');
      await service.regenerate();
      expect(service.messages().map((m) => [m.role, m.text])).toEqual([
        ['user', 'hola'],
        ['model', 'segunda']
      ]);
      expect(recorded[1]?.body?.['messages']).toEqual([{ role: 'user', text: 'hola' }]);
    });

    it('tras un error con texto parcial reemplaza la respuesta incompleta', async () => {
      const { service } = setup({
        chat: (n) => (n === 1 ? sseResponse([tokenEvent('corta')]) : sseResponse([tokenEvent('completa'), DONE]))
      });
      await service.send('hola');
      expect(service.phase()).toBe('error');
      await service.regenerate();
      expect(service.error()).toBeNull();
      expect(service.messages().map((m) => [m.role, m.text, m.status])).toEqual([
        ['user', 'hola', 'complete'],
        ['model', 'completa', 'complete']
      ]);
    });

    it('no hace nada sin mensajes del usuario', async () => {
      const { service, recorded } = setup({});
      await service.regenerate();
      expect(recorded.length).toBe(0);
    });
  });

  describe('reset', () => {
    it('vacía mensajes, error y remaining', async () => {
      const { service } = setup({ chat: () => sseResponse([tokenEvent('hola'), DONE]) });
      await service.send('hola');
      service.reset();
      expect(service.messages()).toEqual([]);
      expect(service.hasStarted()).toBeFalse();
      expect(service.phase()).toBe('idle');
      expect(service.error()).toBeNull();
      expect(service.remaining()).toBeNull();
    });

    it('durante un stream lo aborta y no deja texto residual', async () => {
      const open = openStreamFetch();
      const { service } = setup({ fetch: open.fetch });
      const run = service.send('hola');
      await waitUntil(() => open.signals.length === 1);
      open.push(tokenEvent('parcial'));
      await waitUntil(() => service.messages()[1]?.text === 'parcial');
      service.reset();
      await run;
      expect(open.signals[0]?.aborted).toBeTrue();
      expect(service.messages()).toEqual([]);
      expect(service.phase()).toBe('idle');
      expect(service.error()).toBeNull();
    });
  });

  describe('errores previos al stream', () => {
    const cases = [
      { name: '403', response: () => jsonResponse(403, { error: 'FORBIDDEN' }), kind: 'forbidden', classic: true },
      {
        name: '429 con Retry-After',
        response: () => jsonResponse(429, { error: 'RATE_LIMIT' }, { 'Retry-After': '12' }),
        kind: 'rate-limit',
        classic: false,
        retry: 12
      },
      {
        name: '503 CHAT_DISABLED',
        response: () => jsonResponse(503, { error: 'CHAT_DISABLED' }),
        kind: 'disabled',
        classic: true
      },
      {
        name: '503 CAP_REACHED',
        response: () => jsonResponse(503, { error: 'CAP_REACHED' }),
        kind: 'cap-reached',
        classic: true
      },
      {
        name: '503 UNAVAILABLE',
        response: () => jsonResponse(503, { error: 'UNAVAILABLE' }),
        kind: 'unavailable',
        classic: true
      }
    ] as const;

    for (const c of cases) {
      it(`${c.name}: fase error, sin respuesta vacía y mensaje del usuario conservado`, async () => {
        const { service } = setup({ chat: () => c.response() });
        await service.send('hola');
        expect(service.phase()).toBe('error');
        expect(service.error()?.kind).toBe(c.kind);
        expect(service.error()?.showClassicLink).toBe(c.classic);
        if ('retry' in c) {
          expect(service.error()?.retryAfterSeconds).toBe(c.retry);
        }
        expect(service.messages().map((m) => m.role)).toEqual(['user']);
      });
    }

    it('fallo de red', async () => {
      const { service } = setup({
        fetch: async () => {
          throw new TypeError('Failed to fetch');
        }
      });
      await service.send('hola');
      expect(service.phase()).toBe('error');
      expect(service.error()).toEqual({ kind: 'network', showClassicLink: true });
      expect(service.messages().map((m) => m.role)).toEqual(['user']);
    });

    it('se puede reintentar tras el error y el error se limpia al tener éxito', async () => {
      const { service } = setup({
        chat: (n) => (n === 1 ? jsonResponse(503, { error: 'UNAVAILABLE' }) : sseResponse([tokenEvent('ok'), DONE]))
      });
      await service.send('hola');
      await service.regenerate();
      expect(service.error()).toBeNull();
      expect(service.messages().map((m) => m.text)).toEqual(['hola', 'ok']);
    });
  });

  describe('evento error dentro del stream', () => {
    const expected: Record<StreamErrorCode, { kind: ChatErrorKind; classic: boolean }> = {
      UPSTREAM: { kind: 'upstream', classic: true },
      BLOCKED: { kind: 'blocked', classic: false },
      INVALID: { kind: 'invalid', classic: false },
      FORBIDDEN: { kind: 'forbidden', classic: true },
      RATE_LIMIT: { kind: 'rate-limit', classic: false }
    };

    for (const code of Object.keys(expected) as StreamErrorCode[]) {
      it(`${code} con texto parcial lo conserva como incompleto`, async () => {
        const { service } = setup({
          chat: () => sseResponse([tokenEvent('abc'), `event: error\ndata: {"code":"${code}"}\n\n`])
        });
        await service.send('hola');
        expect(service.phase()).toBe('error');
        expect(service.error()?.kind).toBe(expected[code].kind);
        expect(service.error()?.showClassicLink).toBe(expected[code].classic);
        expect(service.messages()[1]).toEqual(jasmine.objectContaining({ text: 'abc', status: 'error' }));
      });

      it(`${code} sin texto elimina la respuesta vacía`, async () => {
        const { service } = setup({ chat: () => sseResponse([`event: error\ndata: {"code":"${code}"}\n\n`]) });
        await service.send('hola');
        expect(service.error()?.kind).toBe(expected[code].kind);
        expect(service.messages().map((m) => m.role)).toEqual(['user']);
      });
    }
  });

  describe('vote', () => {
    async function withAnswer(feedback: () => Response | Promise<Response>) {
      const ctx = setup({ chat: () => sseResponse([tokenEvent('hola'), DONE]), feedback });
      await ctx.service.send('hola');
      const id = ctx.service.messages()[1]?.id ?? '';
      return { ...ctx, id };
    }

    it('deshabilita el voto de inmediato y lo mantiene si el envío funciona', async () => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      const { service, id, recorded } = await withAnswer(async () => {
        await gate;
        return new Response(null, { status: 204 });
      });
      const run = service.vote(id, 'up');
      expect(service.messages()[1]?.vote).toBe('up');
      await service.vote(id, 'down');
      expect(service.messages()[1]?.vote).toBe('up');
      release();
      await run;
      expect(service.messages()[1]?.vote).toBe('up');
      expect(recorded.filter((r) => r.url === '/api/feedback').length).toBe(1);
      expect(recorded.find((r) => r.url === '/api/feedback')?.body).toEqual({ vote: 'up' });
    });

    it('vuelve a habilitar el voto si el envío falla (HTTP o red)', async () => {
      const failing = await withAnswer(() => new Response(null, { status: 500 }));
      await failing.service.vote(failing.id, 'down');
      expect(failing.service.messages()[1]?.vote).toBeUndefined();
      expect('vote' in (failing.service.messages()[1] ?? {})).toBeFalse();
    });

    it('permite reintentar tras un fallo de red', async () => {
      let calls = 0;
      const { service, id } = await withAnswer(() => {
        calls++;
        if (calls === 1) {
          throw new TypeError('network');
        }
        return new Response(null, { status: 204 });
      });
      await service.vote(id, 'up');
      expect(service.messages()[1]?.vote).toBeUndefined();
      await service.vote(id, 'up');
      expect(service.messages()[1]?.vote).toBe('up');
    });

    it('no permite votar mensajes del usuario ni ids inexistentes', async () => {
      const { service, recorded } = await withAnswer(() => new Response(null, { status: 204 }));
      await service.vote(service.messages()[0]?.id ?? '', 'up');
      await service.vote('nope', 'up');
      expect(recorded.some((r) => r.url === '/api/feedback')).toBeFalse();
    });
  });

  it('no usa localStorage ni sessionStorage durante una conversación completa', async () => {
    const spies = [
      spyOn(Storage.prototype, 'getItem'),
      spyOn(Storage.prototype, 'setItem'),
      spyOn(Storage.prototype, 'removeItem'),
      spyOn(Storage.prototype, 'clear')
    ];
    const { service } = setup({ chat: () => sseResponse([tokenEvent('hola'), DONE]) });
    await service.send('hola');
    await service.vote(service.messages()[1]?.id ?? '', 'up');
    await service.regenerate();
    service.reset();
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
