import type { GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { FUNCTION_DECLARATIONS, GeminiClient, GeminiUpstreamError } from './gemini-client';
import type { GeminiSdk } from './gemini-client';
import type { GeminiChunk, GeminiInput } from './gemini-port';
import { PROJECTS } from './link-table';

const INPUT: GeminiInput = {
  systemInstruction: 'sys',
  contents: [
    { role: 'user', text: 'hola' },
    { role: 'model', text: 'qué tal' },
    { role: 'user', text: 'cv?' }
  ],
  model: 'gemini-test',
  maxOutputTokens: 321,
  thinkingLevel: 'low'
};

function chunk(value: unknown): GenerateContentResponse {
  return value as GenerateContentResponse;
}

function fakeSdk(items: readonly unknown[], failAfter?: Error) {
  const calls: GenerateContentParameters[] = [];
  const sdk: GeminiSdk = {
    generateContentStream(params) {
      calls.push(params);
      return Promise.resolve(
        (async function* () {
          for (const item of items) yield chunk(item);
          if (failAfter) throw failAfter;
        })()
      );
    }
  };
  return { calls, factory: () => sdk };
}

async function collect(client: GeminiClient, signal = new AbortController().signal): Promise<GeminiChunk[]> {
  const out: GeminiChunk[] = [];
  for await (const c of client.stream(INPUT, signal)) out.push(c);
  return out;
}

describe('GeminiClient', () => {
  it('envía la configuración esperada', async () => {
    const { calls, factory } = fakeSdk([]);
    await collect(new GeminiClient({ apiKey: 'k', sdkFactory: factory }));
    const params = calls[0]!;
    expect(params.model).toBe('gemini-test');
    expect(params.contents).toEqual([
      { role: 'user', parts: [{ text: 'hola' }] },
      { role: 'model', parts: [{ text: 'qué tal' }] },
      { role: 'user', parts: [{ text: 'cv?' }] }
    ]);
    const config = params.config!;
    expect(config.systemInstruction).toBe('sys');
    expect(config.maxOutputTokens).toBe(321);
    expect(config.thinkingConfig).toEqual({ thinkingLevel: 'LOW' });
    expect(config.thinkingConfig).not.toHaveProperty('thinkingBudget');
    expect(config.abortSignal).toBeInstanceOf(AbortSignal);
    const decls = (config.tools![0] as { functionDeclarations: typeof FUNCTION_DECLARATIONS }).functionDeclarations;
    expect(decls.map((d) => d.name)).toEqual([
      'show_cv',
      'show_project',
      'show_contact',
      'show_learning',
      'show_recommendations',
      'show_architecture',
      'report_missing_info'
    ]);
    expect(decls[1]!.parameters!.properties!['id']!.enum).toEqual(Object.keys(PROJECTS));
  });

  it('usa MINIMAL por defecto', async () => {
    const { calls, factory } = fakeSdk([]);
    const client = new GeminiClient({ apiKey: 'k', sdkFactory: factory });
    for await (const c of client.stream({ ...INPUT, thinkingLevel: undefined }, new AbortController().signal)) void c;
    expect(calls[0]!.config!.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
  });

  it('emite texto y tool calls recorriendo parts, incluso con chunks solo de finishReason', async () => {
    const { factory } = fakeSdk([
      { candidates: [{ content: { parts: [{ text: 'Hola ' }, { text: 'mundo' }] } }] },
      { candidates: [{ content: { parts: [{ functionCall: { name: 'show_project', args: { id: 'laes' } } }] } }] },
      { candidates: [{ finishReason: 'STOP' }] }
    ]);
    expect(await collect(new GeminiClient({ apiKey: 'k', sdkFactory: factory }))).toEqual([
      { kind: 'text', text: 'Hola ' },
      { kind: 'text', text: 'mundo' },
      { kind: 'tool', name: 'show_project', args: { id: 'laes' } }
    ]);
  });

  it('emite blocked con finishReason SAFETY y se detiene', async () => {
    const { factory } = fakeSdk([
      { candidates: [{ finishReason: 'SAFETY' }] },
      { candidates: [{ content: { parts: [{ text: 'no' }] } }] }
    ]);
    expect(await collect(new GeminiClient({ apiKey: 'k', sdkFactory: factory }))).toEqual([{ kind: 'blocked' }]);
  });

  it('emite blocked con promptFeedback.blockReason', async () => {
    const { factory } = fakeSdk([{ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } }]);
    expect(await collect(new GeminiClient({ apiKey: 'k', sdkFactory: factory }))).toEqual([{ kind: 'blocked' }]);
  });

  it('mapea errores del SDK a UPSTREAM sin propagar el mensaje', async () => {
    const secret = 'key AIza-SECRET';
    const { factory } = fakeSdk([{ candidates: [{ content: { parts: [{ text: 'a' }] } }] }], new Error(secret));
    const err = await collect(new GeminiClient({ apiKey: 'k', sdkFactory: factory })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GeminiUpstreamError);
    expect((err as GeminiUpstreamError).code).toBe('UPSTREAM');
    expect((err as GeminiUpstreamError).message).not.toContain(secret);
  });

  it('mapea el fallo al iniciar el stream a UPSTREAM', async () => {
    const client = new GeminiClient({
      apiKey: 'k',
      sdkFactory: () => ({ generateContentStream: () => Promise.reject(new Error('AIza-SECRET')) })
    });
    const err = await collect(client).catch((e: unknown) => e);
    expect((err as GeminiUpstreamError).code).toBe('UPSTREAM');
    expect((err as GeminiUpstreamError).message).not.toContain('AIza');
  });

  it('el abortSignal enviado se cancela con el de la petición', async () => {
    const { calls, factory } = fakeSdk([]);
    const controller = new AbortController();
    await collect(new GeminiClient({ apiKey: 'k', sdkFactory: factory }), controller.signal);
    const sent = calls[0]!.config!.abortSignal!;
    expect(sent.aborted).toBe(false);
    controller.abort();
    expect(sent.aborted).toBe(true);
  });
});
