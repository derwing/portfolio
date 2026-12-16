import {
  CHAT_LIMITS,
  type ChatLang,
  type StreamErrorCode,
  type StreamEvent
} from '../../src/shared/chat-contract/types';
import { encodeEvent } from '../../src/shared/chat-contract/sse';
import { validateChatRequest } from '../../src/shared/chat-contract/validate';
import type { CounterStore } from './blob-counter';
import type { AppConfig } from './config';
import { createGuard, type Guard, type KillSwitchFlagReader } from './guard';
import type { GeminiPort } from './gemini-port';
import { BASE_HEADERS, preStreamError } from './http';
import { resolveToolCall } from './link-table';
import { buildLogEvent, metricsForRequest, recordMetrics, type LogContext, type UnavailableReason } from './logging';
import { isOriginAllowed } from './origin';
import { buildQuestionSample, sampleKey, shouldSample, type QuestionSample } from './samples';
import { GAP_ANSWER_MAX, GAP_TOOL_NAME, buildKnowledgeGap, gapKey, gapTopic, type KnowledgeGap } from './gaps';
import { resolveReplyLanguage } from './reply-language';
import { buildSystemInstruction } from './system-instruction';
import { mapUpstreamError } from './upstream-errors';

/**
 * Lógica de `POST /api/chat` (design: pipeline de `chat.mts`). Todas las dependencias se inyectan
 * para poder probarla sin red, sin Blobs reales y sin la API de Gemini. `chat.mts` solo las cablea.
 */

/** Idioma por defecto cuando el request no trae `lang` (el cliente envía `es` si su idioma activo es `es`). */
export const DEFAULT_LANG: ChatLang = 'es';

export const SSE_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  'X-Content-Type-Options': 'nosniff'
};

export type ChatConfig = Pick<
  AppConfig,
  | 'model'
  | 'maxOutputTokens'
  | 'thinkingLevel'
  | 'chatEnabled'
  | 'allowedOrigins'
  | 'allowPreviewOrigins'
  | 'rateShortMax'
  | 'rateShortWindowSeconds'
  | 'rateDailyMax'
  | 'globalDailyCap'
  | 'questionSampleRate'
>;

export interface ChatLogger {
  info(line: string): void;
  warn(line: string): void;
}

export interface ChatHandlerDeps {
  /** Crea el cliente de Gemini con la API key ya leída de los secretos. */
  readonly gemini: (apiKey: string) => GeminiPort;
  readonly counters: CounterStore;
  readonly flagReader: KillSwitchFlagReader;
  /** Conocimiento ya filtrado (`loadKnowledge`). Si lanza, la petición responde `UNAVAILABLE`. */
  readonly loadKnowledge: () => Promise<string>;
  readonly config: () => ChatConfig;
  readonly secrets: () => { readonly geminiApiKey: string | undefined; readonly ipSalt: string | undefined };
  /** Guarda un Question_Sample (clave `{yyyymmdd}/{uuid}` de la tienda `chat-samples`). */
  readonly saveSample: (key: string, sample: QuestionSample) => Promise<void>;
  /** Guarda una pregunta sin respuesta en `knowledge.md` (tienda `chat-gaps`). Mejor esfuerzo. */
  readonly saveGap: (key: string, gap: KnowledgeGap) => Promise<void>;
  readonly now?: () => number;
  /** Devuelve un número en [0, 1). */
  readonly random?: () => number;
  readonly logger?: ChatLogger;
}

export interface ChatRequestContext {
  readonly ip?: string | null;
  /** `context.waitUntil` de Netlify. Si falta, el trabajo de cierre se espera antes de cerrar el stream. */
  readonly waitUntil?: (promise: Promise<unknown>) => void;
}

const DEFAULT_LOGGER: ChatLogger = {
  info: (line) => console.log(line),
  warn: (line) => console.warn(line)
};

const ALLOWED_METHODS = 'POST, OPTIONS';

function isJsonContentType(value: string | null): boolean {
  const mediaType = value?.split(';')[0]?.trim().toLowerCase();
  return mediaType === 'application/json';
}

type BodyResult = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly tooLarge: boolean };

/** Lee el cuerpo sin superar `maxBytes`: rechaza por `Content-Length` y corta el flujo al excederse. */
async function readBodyBounded(request: Request, maxBytes: number): Promise<BodyResult> {
  const declared = request.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared.trim()) && Number(declared) > maxBytes) {
    return { ok: false, tooLarge: true };
  }
  if (request.body === null) {
    return { ok: false, tooLarge: false };
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, tooLarge: false };
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, tooLarge: false };
  }
}

function classifyUpstreamError(error: unknown): Extract<StreamErrorCode, 'UPSTREAM' | 'BLOCKED'> {
  if (typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'BLOCKED') {
    return 'BLOCKED';
  }
  return mapUpstreamError(error);
}

function corsPreflight(request: Request, config: ChatConfig): Response {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = { ...BASE_HEADERS, Allow: ALLOWED_METHODS };
  if (origin === null || origin === '') {
    return new Response(null, { status: 204, headers });
  }
  // Para CORS solo cuenta el origen exacto; `Sec-Fetch-Site` no aplica a una preflight.
  if (!isOriginAllowed(origin, 'same-origin', config)) {
    return preStreamError('FORBIDDEN');
  }
  return new Response(null, {
    status: 204,
    headers: {
      ...headers,
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': ALLOWED_METHODS,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600',
      Vary: 'Origin'
    }
  });
}

export function createChatHandler(deps: ChatHandlerDeps) {
  const now = deps.now ?? Date.now;
  const random = deps.random ?? Math.random;
  const logger = deps.logger ?? DEFAULT_LOGGER;
  let guardCache: { readonly salt: string; readonly guard: Guard } | null = null;

  // El guard conserva la caché de 30 s del Kill_Switch: se reutiliza mientras no cambie la sal.
  function guardFor(salt: string, config: ChatConfig): Guard {
    if (guardCache?.salt !== salt) {
      guardCache = {
        salt,
        guard: createGuard({ counters: deps.counters, readFlag: deps.flagReader, config, ipSalt: salt, now })
      };
    }
    return guardCache.guard;
  }

  function logRequest(startedAt: number, config: ChatConfig, messageCount: number, extra: Partial<LogContext>): void {
    const ctx: LogContext = {
      nowMs: now(),
      status: 200,
      latencyMs: now() - startedAt,
      model: config.model,
      messageCount,
      ...extra
    };
    logger.info(JSON.stringify(buildLogEvent(ctx)));
  }

  return async function handleChat(request: Request, context: ChatRequestContext = {}): Promise<Response> {
    const startedAt = now();
    const config = deps.config();

    const reject = (response: Response, errorCode: string, messageCount = 0, reason?: UnavailableReason): Response => {
      logRequest(startedAt, config, messageCount, { status: response.status, errorCode, reason });
      return response;
    };

    if (request.method === 'OPTIONS') {
      return corsPreflight(request, config);
    }
    if (request.method !== 'POST') {
      return reject(preStreamError('METHOD_NOT_ALLOWED', { allow: ALLOWED_METHODS }), 'METHOD_NOT_ALLOWED');
    }
    if (!isOriginAllowed(request.headers.get('origin'), request.headers.get('sec-fetch-site'), config, request.url)) {
      return reject(preStreamError('FORBIDDEN'), 'FORBIDDEN');
    }
    if (!isJsonContentType(request.headers.get('content-type'))) {
      return reject(preStreamError('INVALID'), 'INVALID');
    }
    const body = await readBodyBounded(request, CHAT_LIMITS.maxBodyBytes);
    if (!body.ok) {
      return body.tooLarge
        ? reject(preStreamError('PAYLOAD_TOO_LARGE'), 'PAYLOAD_TOO_LARGE')
        : reject(preStreamError('INVALID'), 'INVALID');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(body.text);
    } catch {
      return reject(preStreamError('INVALID'), 'INVALID');
    }
    const validation = validateChatRequest(parsed);
    if (!validation.ok) {
      return reject(preStreamError('INVALID'), 'INVALID');
    }
    const { messages } = validation.value;
    const lang: ChatLang = validation.value.lang ?? DEFAULT_LANG;

    // Secretos y conocimiento antes del guard: si faltan, no se consume cuota.
    const { geminiApiKey, ipSalt } = deps.secrets();
    if (!geminiApiKey || !ipSalt) {
      const reason: UnavailableReason = geminiApiKey ? 'missing-ip-salt' : 'missing-gemini-key';
      return reject(preStreamError('UNAVAILABLE'), 'UNAVAILABLE', messages.length, reason);
    }
    let systemInstruction: string;
    try {
      systemInstruction = buildSystemInstruction(
        lang,
        await deps.loadKnowledge(),
        resolveReplyLanguage(messages, lang)
      );
    } catch {
      return reject(preStreamError('UNAVAILABLE'), 'UNAVAILABLE', messages.length, 'knowledge-unavailable');
    }

    const decision = await guardFor(ipSalt, config).check(context.ip);
    if (!decision.allowed) {
      return reject(
        preStreamError(decision.error, { retryAfterSeconds: decision.retryAfterSeconds }),
        decision.error,
        messages.length,
        decision.error === 'UNAVAILABLE' ? 'storage-unavailable' : undefined
      );
    }
    if (decision.capWarning) {
      logger.warn(JSON.stringify({ event: 'cap-warning', ...decision.capUsage }));
    }

    const gemini = deps.gemini(geminiApiKey);
    const abort = new AbortController();
    const signal = AbortSignal.any([request.signal, abort.signal]);
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let open = true;
        const send = (event: StreamEvent): void => {
          if (!open) return;
          try {
            controller.enqueue(encoder.encode(encodeEvent(event)));
          } catch {
            open = false;
          }
        };
        let toolsAccepted = 0;
        let toolsDropped = 0;
        let answerExcerpt = '';
        let missingTopic: string | null = null;
        let firstTool: { name: string; accepted: boolean } | undefined;
        let errorCode: string | undefined;
        let terminal: StreamEvent | null = null;

        try {
          const chunks = gemini.stream(
            {
              systemInstruction,
              contents: messages.map((m) => ({ role: m.role, text: m.text })),
              model: config.model,
              maxOutputTokens: config.maxOutputTokens,
              thinkingLevel: config.thinkingLevel
            },
            signal
          );
          for await (const chunk of chunks) {
            if (signal.aborted) break;
            if (chunk.kind === 'text') {
              if (answerExcerpt.length < GAP_ANSWER_MAX) answerExcerpt += chunk.text;
              send({ type: 'token', data: { t: chunk.text } });
            } else if (chunk.kind === 'tool' && chunk.name === GAP_TOOL_NAME) {
              // Registro interno: no se envía al cliente ni cuenta como tool aceptada o descartada.
              const topic = gapTopic(chunk.args);
              missingTopic = missingTopic ? (topic ? `${missingTopic}; ${topic}` : missingTopic) : topic;
            } else if (chunk.kind === 'tool') {
              const action = resolveToolCall(chunk.name, chunk.args);
              firstTool ??= { name: chunk.name, accepted: action !== null };
              if (action === null) {
                toolsDropped++;
              } else {
                toolsAccepted++;
                send({ type: 'action', data: action } as StreamEvent);
              }
            } else {
              errorCode = 'BLOCKED';
              break;
            }
          }
          if (signal.aborted) {
            errorCode = 'CLIENT_ABORT';
          }
        } catch (error) {
          errorCode = signal.aborted ? 'CLIENT_ABORT' : classifyUpstreamError(error);
        }

        if (errorCode === 'CLIENT_ABORT') {
          terminal = null;
        } else if (errorCode === 'BLOCKED' || errorCode === 'UPSTREAM') {
          terminal = { type: 'error', data: { code: errorCode } };
        } else {
          terminal = { type: 'done', data: { remaining: decision.remaining } };
        }
        if (terminal) send(terminal);

        // Cierre (mejor esfuerzo): muestra, métricas y log. Nunca afecta a la respuesta.
        const finalize = async (): Promise<void> => {
          const nowMs = now();
          const extra: Partial<LogContext> = {
            toolsAccepted,
            toolsDropped,
            capUsage: decision.capUsage,
            ...(errorCode !== undefined ? { errorCode } : {}),
            ...(firstTool ? { tool: firstTool } : {})
          };
          try {
            logRequest(startedAt, config, messages.length, extra);
          } catch {
            // el log nunca rompe el cierre
          }
          const tasks: Promise<unknown>[] = [
            recordMetrics(deps.counters, nowMs, metricsForRequest({ errorCode, toolsAccepted, toolsDropped }))
          ];
          if (shouldSample(config.questionSampleRate, random())) {
            const sample = buildQuestionSample(messages, lang, nowMs);
            if (sample) {
              const key = sampleKey(nowMs).slice('samples/'.length);
              tasks.push(deps.saveSample(key, sample).catch(() => undefined));
            }
          }
          if (missingTopic !== null && errorCode === undefined) {
            const gap = buildKnowledgeGap(messages, lang, missingTopic, answerExcerpt, nowMs);
            if (gap) tasks.push(deps.saveGap(gapKey(nowMs), gap).catch(() => undefined));
          }
          await Promise.allSettled(tasks);
        };
        const work = finalize().catch(() => undefined);
        if (context.waitUntil) {
          context.waitUntil(work);
        } else {
          await work;
        }
        if (open) {
          open = false;
          try {
            controller.close();
          } catch {
            // ya cerrado por el cliente
          }
        }
      },
      cancel() {
        abort.abort();
      }
    });

    return new Response(stream, { status: 200, headers: SSE_HEADERS });
  };
}
