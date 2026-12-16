import { describe, expect, it } from 'vitest';
import { SseParser } from '../../src/shared/chat-contract/sse';
import type { StreamEvent } from '../../src/shared/chat-contract/types';
import { createBlobCounterStore } from './blob-counter';
import { createChatHandler, type ChatHandlerDeps } from './chat-handler';
import { parseConfig } from './config';
import type { GeminiChunk, GeminiInput, GeminiPort } from './gemini-port';
import { utcDayKey } from './guard';
import type { KnowledgeGap } from './gaps';
import type { QuestionSample } from './samples';
import { FakeBlobStore } from './testing/fake-blob-store';

const NOW = Date.UTC(2025, 0, 15, 12, 0, 0);
const ORIGIN = 'https://derwing-portfolio.netlify.app';
const URL_CHAT = `${ORIGIN}/api/chat`;
const VALID_BODY = { messages: [{ role: 'user', text: 'Hola, ¿qué stack usas?' }], lang: 'es' };

type Script = readonly (GeminiChunk | Error)[];

class FakeGemini implements GeminiPort {
  calls: GeminiInput[] = [];
  signal: AbortSignal | undefined;
  constructor(private readonly script: Script = []) {}
  async *stream(input: GeminiInput, signal: AbortSignal): AsyncGenerator<GeminiChunk> {
    this.calls.push(input);
    this.signal = signal;
    for (const item of this.script) {
      if (item instanceof Error) throw item;
      yield item;
    }
  }
}

interface SetupOptions {
  script?: Script;
  env?: Record<string, string>;
  secrets?: { geminiApiKey: string | undefined; ipSalt: string | undefined };
  flag?: string | null;
  random?: number;
  loadKnowledge?: () => Promise<string>;
  gemini?: GeminiPort;
}

function setup(options: SetupOptions = {}) {
  const stores = new Map<string, FakeBlobStore>();
  const store = (name: string): FakeBlobStore => {
    if (!stores.has(name)) stores.set(name, new FakeBlobStore());
    return stores.get(name) as FakeBlobStore;
  };
  const gemini = options.gemini ?? new FakeGemini(options.script);
  const samples: { key: string; sample: QuestionSample }[] = [];
  const gaps: { key: string; gap: KnowledgeGap }[] = [];
  const logs: string[] = [];
  const warns: string[] = [];
  const config = parseConfig({ CHAT_ENABLED: 'true', QUESTION_SAMPLE_RATE: '0', ...options.env });
  const deps: ChatHandlerDeps = {
    gemini: () => gemini,
    counters: createBlobCounterStore({ openStore: store, sleep: async () => undefined }),
    flagReader: async () => options.flag ?? null,
    loadKnowledge: options.loadKnowledge ?? (async () => '# Conocimiento\nStack: Angular.'),
    config: () => config,
    secrets: () => options.secrets ?? { geminiApiKey: 'test-key', ipSalt: 'test-salt' },
    saveSample: async (key, sample) => {
      samples.push({ key, sample });
    },
    saveGap: async (key, gap) => {
      gaps.push({ key, gap });
    },
    now: () => NOW,
    random: () => options.random ?? 0.5,
    logger: { info: (line) => logs.push(line), warn: (line) => warns.push(line) }
  };
  const handle = createChatHandler(deps);
  return { handle, gemini, stores, store, samples, gaps, logs, warns };
}

function post(body: unknown, init: { headers?: Record<string, string>; raw?: string } = {}): Request {
  return new Request(URL_CHAT, {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json', ...init.headers },
    body: init.raw ?? JSON.stringify(body)
  });
}

async function readEvents(response: Response): Promise<StreamEvent[]> {
  const parser = new SseParser();
  return parser.push(await response.text());
}

describe('chat handler: flujo feliz', () => {
  it('reenvía texto, acción y un único done con remaining', async () => {
    const t = setup({
      script: [
        { kind: 'text', text: 'Uso ' },
        { kind: 'text', text: 'Angular.' },
        { kind: 'tool', name: 'show_project', args: { id: 'laes', url: 'https://evil.example' } }
      ]
    });
    const res = await t.handle(post(VALID_BODY), { ip: '1.2.3.4' });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/event-stream; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-store, no-transform');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const events = await readEvents(res);
    expect(events).toEqual([
      { type: 'token', data: { t: 'Uso ' } },
      { type: 'token', data: { t: 'Angular.' } },
      { type: 'action', data: { name: 'show_project', args: { id: 'laes', url: 'https://laes.netlify.app' } } },
      { type: 'done', data: { remaining: 59 } }
    ]);
    expect(events.filter((e) => e.type === 'done' || e.type === 'error')).toHaveLength(1);
  });

  it('envía a Gemini la instrucción con el idioma, el historial y la configuración', async () => {
    const t = setup({ script: [{ kind: 'text', text: 'ok' }] });
    const body = {
      messages: [
        { role: 'user', text: 'a' },
        { role: 'model', text: 'b' },
        { role: 'user', text: 'c' }
      ]
    };
    await (await t.handle(post(body))).text();
    const gemini = t.gemini as FakeGemini;
    expect(gemini.calls).toHaveLength(1);
    const call = gemini.calls[0] as GeminiInput;
    expect(call.systemInstruction).toContain('es (español)');
    expect(call.systemInstruction).toContain('Stack: Angular.');
    expect(call.systemInstruction).not.toContain('Hola');
    expect(call.contents).toEqual(body.messages);
    expect(call.model).toBe('gemini-3.5-flash-lite');
    expect(call.maxOutputTokens).toBe(600);
  });

  it('usa el idioma del request y registra métricas y un log sin texto', async () => {
    const t = setup({ script: [{ kind: 'text', text: 'Hi' }] });
    await (
      await t.handle(post({ messages: [{ role: 'user', text: 'secreto-xyz' }], lang: 'en' }), { ip: '9.9.9.9' })
    ).text();
    expect(((t.gemini as FakeGemini).calls[0] as GeminiInput).systemInstruction).toContain('en (inglés)');
    expect(t.store('chat-metrics').peek(`${utcDayKey(NOW)}/requests`)).toEqual({ count: 1 });
    expect(t.logs).toHaveLength(1);
    const log = JSON.parse(t.logs[0] as string) as Record<string, unknown>;
    expect(log).toMatchObject({ status: 200, messageCount: 1, toolsAccepted: 0, toolsDropped: 0 });
    expect(t.logs[0]).not.toContain('secreto-xyz');
    expect(t.logs[0]).not.toContain('9.9.9.9');
  });
});

describe('chat handler: idioma de la respuesta', () => {
  async function instructionFor(text: string, lang: 'es' | 'en'): Promise<string> {
    const t = setup({ script: [{ kind: 'text', text: 'ok' }] });
    await (await t.handle(post({ messages: [{ role: 'user', text }], lang }))).text();
    return ((t.gemini as FakeGemini).calls[0] as GeminiInput).systemInstruction;
  }
  it('responde en inglés a una pregunta en inglés aunque la interfaz esté en español', async () => {
    const text = await instructionFor('Which project are you most proud of?', 'es');
    expect(text).toContain('Responde SIEMPRE en INGLÉS (ENGLISH)');
  });
  it('responde en español a una pregunta en español aunque la interfaz esté en inglés', async () => {
    const text = await instructionFor('¿De qué proyecto estás más orgulloso?', 'en');
    expect(text).toContain('Responde SIEMPRE en ESPAÑOL');
  });
  it('usa el idioma de interfaz si la pregunta es ambigua', async () => {
    expect(await instructionFor('CV?', 'en')).toContain('Responde SIEMPRE en INGLÉS (ENGLISH)');
  });
});
describe('chat handler: errores dentro del stream', () => {
  it('emite error UPSTREAM a mitad del stream y ningún done', async () => {
    const t = setup({ script: [{ kind: 'text', text: 'Parcial' }, new Error('mensaje interno del proveedor')] });
    const text = await (await t.handle(post(VALID_BODY))).text();
    const events = new SseParser().push(text);
    expect(events).toEqual([
      { type: 'token', data: { t: 'Parcial' } },
      { type: 'error', data: { code: 'UPSTREAM' } }
    ]);
    expect(text).not.toContain('mensaje interno');
    expect(t.store('chat-metrics').peek(`${utcDayKey(NOW)}/errors.UPSTREAM`)).toEqual({ count: 1 });
  });

  it('emite error BLOCKED cuando Gemini bloquea la respuesta', async () => {
    const t = setup({ script: [{ kind: 'blocked' }, { kind: 'text', text: 'no debe salir' }] });
    const events = await readEvents(await t.handle(post(VALID_BODY)));
    expect(events).toEqual([{ type: 'error', data: { code: 'BLOCKED' } }]);
  });

  it('clasifica como BLOCKED un error del cliente con ese código', async () => {
    const blocked = Object.assign(new Error('x'), { code: 'BLOCKED' });
    const t = setup({ script: [blocked] });
    expect(await readEvents(await t.handle(post(VALID_BODY)))).toEqual([{ type: 'error', data: { code: 'BLOCKED' } }]);
  });

  it('descarta tools no válidas, las registra y no emite acción', async () => {
    const t = setup({
      script: [
        { kind: 'tool', name: 'show_project', args: { id: 'no-existe' } },
        { kind: 'tool', name: 'show_secret', args: {} },
        { kind: 'tool', name: 'rm_rf', args: {} },
        { kind: 'tool', name: 'show_contact', args: {} }
      ]
    });
    const events = await readEvents(await t.handle(post(VALID_BODY)));
    expect(events.map((e) => e.type)).toEqual(['action', 'done']);
    const log = JSON.parse(t.logs[0] as string) as Record<string, unknown>;
    expect(log).toMatchObject({ toolsAccepted: 1, toolsDropped: 3, tool: { name: 'show_project', accepted: false } });
    const day = utcDayKey(NOW);
    expect(t.store('chat-metrics').peek(`${day}/toolsDropped`)).toEqual({ count: 1 });
    expect(t.store('chat-metrics').peek(`${day}/toolsAccepted`)).toEqual({ count: 1 });
  });
});

describe('chat handler: huecos de conocimiento', () => {
  it('report_missing_info guarda la pregunta y no llega al cliente', async () => {
    const t = setup({
      script: [
        { kind: 'text', text: 'Eso no lo tengo a la mano. ' },
        { kind: 'tool', name: 'report_missing_info', args: { topic: 'logros en AidPass' } },
        { kind: 'tool', name: 'show_contact', args: {} }
      ]
    });
    const events = await readEvents(await t.handle(post(VALID_BODY)));
    expect(events.map((e) => e.type)).toEqual(['token', 'action', 'done']);
    expect(JSON.stringify(events)).not.toContain('report_missing_info');
    expect(t.gaps).toHaveLength(1);
    expect(t.gaps[0]?.key).toMatch(/^20250115\/[0-9a-f-]{36}$/);
    expect(t.gaps[0]?.gap).toEqual({
      ts: new Date(NOW).toISOString(),
      lang: 'es',
      question: 'Hola, ¿qué stack usas?',
      topic: 'logros en AidPass',
      answer: 'Eso no lo tengo a la mano.'
    });
    const log = JSON.parse(t.logs[0] as string) as Record<string, unknown>;
    expect(log).toMatchObject({ toolsAccepted: 1, toolsDropped: 0 });
  });

  it('no guarda nada si el modelo tenía la información', async () => {
    const t = setup({ script: [{ kind: 'text', text: 'Trabajo con Angular.' }] });
    await readEvents(await t.handle(post(VALID_BODY)));
    expect(t.gaps).toHaveLength(0);
  });

  it('no guarda el hueco si la respuesta termina en error', async () => {
    const t = setup({
      script: [{ kind: 'tool', name: 'report_missing_info', args: { topic: 'x' } }, new Error('boom')]
    });
    await readEvents(await t.handle(post(VALID_BODY)));
    expect(t.gaps).toHaveLength(0);
  });
});

describe('chat handler: cancelación y muestra', () => {
  it('aborta la señal de Gemini si el cliente cancela el stream', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const gemini: FakeGemini = new FakeGemini();
    gemini.stream = async function* (input, signal) {
      gemini.calls.push(input);
      gemini.signal = signal;
      yield { kind: 'text', text: 'uno' };
      await gate;
      yield { kind: 'text', text: 'dos' };
    };
    const t = setup({ gemini });
    const res = await t.handle(post(VALID_BODY));
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    await reader.read();
    await reader.cancel();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(gemini.signal?.aborted).toBe(true);
    const log = JSON.parse(t.logs[0] as string) as Record<string, unknown>;
    expect(log['errorCode']).toBe('CLIENT_ABORT');
  });

  it('guarda una muestra anónima solo si el muestreo lo permite', async () => {
    const sampled = setup({ env: { QUESTION_SAMPLE_RATE: '1' }, random: 0.99, script: [{ kind: 'text', text: 'ok' }] });
    await (await sampled.handle(post(VALID_BODY), { ip: '5.6.7.8' })).text();
    expect(sampled.samples).toHaveLength(1);
    const saved = sampled.samples[0] as { key: string; sample: QuestionSample };
    expect(saved.key).toMatch(/^20250115\/[0-9a-f-]{36}$/);
    expect(Object.keys(saved.sample).sort()).toEqual(['lang', 'text', 'ts']);
    expect(saved.sample.text).toBe('Hola, ¿qué stack usas?');
    expect(JSON.stringify(saved)).not.toContain('5.6.7.8');

    const skipped = setup({ env: { QUESTION_SAMPLE_RATE: '0' }, random: 0, script: [{ kind: 'text', text: 'ok' }] });
    await (await skipped.handle(post(VALID_BODY))).text();
    expect(skipped.samples).toHaveLength(0);
  });

  it('un fallo al guardar la muestra o las métricas no afecta a la respuesta', async () => {
    const t = setup({ env: { QUESTION_SAMPLE_RATE: '1' }, random: 0, script: [{ kind: 'text', text: 'ok' }] });
    const failing = createChatHandler({
      gemini: () => t.gemini,
      counters: {
        get: async () => 0,
        increment: async (store) => {
          if (store === 'chat-metrics') throw new Error('blobs caído');
          return 1;
        }
      },
      flagReader: async () => null,
      loadKnowledge: async () => 'k',
      config: () => parseConfig({ CHAT_ENABLED: 'true', QUESTION_SAMPLE_RATE: '1' }),
      secrets: () => ({ geminiApiKey: 'k', ipSalt: 's' }),
      saveSample: async () => {
        throw new Error('blobs caído');
      },
      saveGap: async () => undefined,
      now: () => NOW,
      random: () => 0,
      logger: { info: () => undefined, warn: () => undefined }
    });
    const events = await readEvents(await failing(post(VALID_BODY)));
    expect(events.map((e) => e.type)).toEqual(['token', 'done']);
  });

  it('usa waitUntil para el trabajo de cierre cuando está disponible', async () => {
    const t = setup({ script: [{ kind: 'text', text: 'ok' }] });
    const pending: Promise<unknown>[] = [];
    const events = await readEvents(await t.handle(post(VALID_BODY), { waitUntil: (p) => pending.push(p) }));
    expect(events.at(-1)?.type).toBe('done');
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    expect(t.logs).toHaveLength(1);
  });
});

describe('chat handler: errores previos al stream (sin llamar a Gemini)', () => {
  async function expectError(
    t: ReturnType<typeof setup>,
    request: Request,
    status: number,
    code: string,
    context: { ip?: string } = {}
  ): Promise<Response> {
    const res = await t.handle(request, context);
    expect(res.status).toBe(status);
    expect(await res.clone().json()).toEqual({ error: code });
    expect((t.gemini as FakeGemini).calls).toHaveLength(0);
    return res;
  }

  it('405 para métodos distintos de POST y OPTIONS', async () => {
    const t = setup();
    const res = await expectError(
      t,
      new Request(URL_CHAT, { method: 'GET', headers: { origin: ORIGIN } }),
      405,
      'METHOD_NOT_ALLOWED'
    );
    expect(res.headers.get('allow')).toBe('POST, OPTIONS');
  });

  it('OPTIONS responde 204 con CORS solo para un origen permitido', async () => {
    const t = setup();
    const ok = await t.handle(new Request(URL_CHAT, { method: 'OPTIONS', headers: { origin: ORIGIN } }));
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(ok.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS');
    const bad = await t.handle(
      new Request(URL_CHAT, { method: 'OPTIONS', headers: { origin: 'https://evil.example' } })
    );
    expect(bad.status).toBe(403);
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('403 con origen no permitido o Sec-Fetch-Site cross-site', async () => {
    const t = setup();
    await expectError(t, post(VALID_BODY, { headers: { origin: 'https://evil.example' } }), 403, 'FORBIDDEN');
    await expectError(t, post(VALID_BODY, { headers: { 'sec-fetch-site': 'cross-site' } }), 403, 'FORBIDDEN');
  });

  it('400 para Content-Type incorrecto, JSON roto, cuerpo vacío y contrato inválido', async () => {
    const t = setup();
    await expectError(t, post(VALID_BODY, { headers: { 'content-type': 'text/plain' } }), 400, 'INVALID');
    await expectError(t, post(null, { raw: '{no es json' }), 400, 'INVALID');
    await expectError(t, post(null, { raw: '' }), 400, 'INVALID');
    await expectError(t, post({ messages: [{ role: 'user', content: 'x' }] }), 400, 'INVALID');
    await expectError(t, post({ messages: [{ role: 'model', text: 'x' }] }), 400, 'INVALID');
  });

  it('acepta application/json con charset', async () => {
    const t = setup({ script: [{ kind: 'text', text: 'ok' }] });
    const res = await t.handle(post(VALID_BODY, { headers: { 'content-type': 'Application/JSON; charset=utf-8' } }));
    expect(res.status).toBe(200);
    await res.text();
  });

  it('413 por Content-Length declarado y por cuerpo que excede el tope sin cabecera', async () => {
    const t = setup();
    await expectError(t, post(VALID_BODY, { headers: { 'content-length': '16385' } }), 413, 'PAYLOAD_TOO_LARGE');
    const big = JSON.stringify({ messages: [{ role: 'user', text: 'x'.repeat(17_000) }] });
    await expectError(t, post(null, { raw: big }), 413, 'PAYLOAD_TOO_LARGE');
  });

  it('429 con Retry-After al superar el límite corto', async () => {
    const t = setup({ env: { RATE_SHORT_MAX: '1' }, script: [{ kind: 'text', text: 'ok' }] });
    await (await t.handle(post(VALID_BODY), { ip: '1.1.1.1' })).text();
    (t.gemini as FakeGemini).calls.length = 0;
    const res = await expectError(t, post(VALID_BODY), 429, 'RATE_LIMIT', { ip: '1.1.1.1' });
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });

  it('503 CHAT_DISABLED con CHAT_ENABLED distinto de true o flag off', async () => {
    await expectError(setup({ env: { CHAT_ENABLED: 'false' } }), post(VALID_BODY), 503, 'CHAT_DISABLED');
    await expectError(setup({ flag: 'off' }), post(VALID_BODY), 503, 'CHAT_DISABLED');
  });

  it('503 CAP_REACHED con Retry-After al agotar el tope global', async () => {
    const t = setup({ env: { GLOBAL_DAILY_CAP: '1' }, script: [{ kind: 'text', text: 'ok' }] });
    await (await t.handle(post(VALID_BODY), { ip: '2.2.2.2' })).text();
    (t.gemini as FakeGemini).calls.length = 0;
    const res = await expectError(t, post(VALID_BODY), 503, 'CAP_REACHED', { ip: '3.3.3.3' });
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });

  it('503 UNAVAILABLE si falta la API key o la sal, sin detalles', async () => {
    for (const [secrets, reason] of [
      [{ geminiApiKey: undefined, ipSalt: 'salt' }, 'missing-gemini-key'],
      [{ geminiApiKey: 'key', ipSalt: undefined }, 'missing-ip-salt']
    ] as const) {
      const t = setup({ secrets });
      const res = await expectError(t, post(VALID_BODY), 503, 'UNAVAILABLE');
      expect(await res.text()).not.toMatch(/key|salt|GEMINI|CHAT_IP|reason/i);
      expect(lastLog(t)['reason']).toBe(reason);
    }
  });

  it('503 UNAVAILABLE si falla el conocimiento o Blobs, sin consumir cuota', async () => {
    const noKnowledge = setup({
      loadKnowledge: async () => {
        throw new Error('KNOWLEDGE_UNAVAILABLE');
      }
    });
    await expectError(noKnowledge, post(VALID_BODY), 503, 'UNAVAILABLE');
    expect(lastLog(noKnowledge)['reason']).toBe('knowledge-unavailable');
    expect(noKnowledge.stores.get('chat-quota')?.peek(utcDayKey(NOW))).toBeUndefined();

    const broken = setup();
    broken.store('chat-rate').failWith = new Error('down');
    await expectError(broken, post(VALID_BODY), 503, 'UNAVAILABLE');
    expect(lastLog(broken)['reason']).toBe('storage-unavailable');
  });
});

function lastLog(t: { logs: string[] }): Record<string, unknown> {
  return JSON.parse(t.logs.at(-1) as string) as Record<string, unknown>;
}
