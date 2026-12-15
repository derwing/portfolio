import { GoogleGenAI, Type } from '@google/genai';
import type {
  FunctionDeclaration,
  GenerateContentParameters,
  GenerateContentResponse,
  ThinkingLevel
} from '@google/genai';
import { DEFAULTS } from './config';
import type { GeminiChunk, GeminiInput, GeminiPort } from './gemini-port';
import { PROJECTS } from './link-table';
import { GAP_TOOL_NAME } from './gaps';
import { isBlockedFinishReason, isBlockedPromptFeedback, mapUpstreamError } from './upstream-errors';
import type { UpstreamErrorCode } from './upstream-errors';

/**
 * Error que sale del cliente Gemini. Solo lleva el código clasificado; el mensaje es fijo
 * y nunca incluye el del SDK (Req 8.10).
 */
export class GeminiUpstreamError extends Error {
  readonly code: UpstreamErrorCode;

  constructor(code: UpstreamErrorCode) {
    super(code === 'BLOCKED' ? 'Respuesta bloqueada por el proveedor.' : 'Fallo del proveedor de IA.');
    this.name = 'GeminiUpstreamError';
    this.code = code;
  }
}

/** Superficie mínima del SDK que usa el cliente; permite inyectar un doble en tests. */
export interface GeminiSdk {
  generateContentStream(params: GenerateContentParameters): Promise<AsyncIterable<GenerateContentResponse>>;
}

export type GeminiSdkFactory = (apiKey: string) => GeminiSdk;

export const defaultSdkFactory: GeminiSdkFactory = (apiKey) => new GoogleGenAI({ apiKey }).models;

export const FUNCTION_DECLARATIONS: readonly FunctionDeclaration[] = [
  {
    name: 'show_cv',
    description: 'Muestra al visitante una tarjeta para ver o descargar el CV de Derwing.'
  },
  {
    name: 'show_project',
    description: 'Muestra al visitante la tarjeta de un proyecto de Derwing.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: {
          type: Type.STRING,
          format: 'enum',
          enum: Object.keys(PROJECTS),
          description: 'Identificador del proyecto.'
        }
      },
      required: ['id']
    }
  },
  {
    name: 'show_contact',
    description: 'Muestra al visitante las opciones de contacto de Derwing.'
  },
  {
    name: 'show_learning',
    description:
      'Muestra al visitante una tarjeta con los cursos más recientes de Derwing y los enlaces a sus perfiles de ejercicios de programación (badges).'
  },
  {
    name: 'show_recommendations',
    description:
      'Muestra al visitante una tarjeta con las recomendaciones públicas de colegas de Derwing y un enlace a la sección de recomendaciones del portafolio.'
  },
  {
    name: 'show_architecture',
    description:
      'Muestra al visitante una tarjeta con el enlace a la página /how-it-works, donde están el diagrama de arquitectura del asistente y su explicación.'
  },
  {
    name: GAP_TOOL_NAME,
    description:
      'Registro interno, invisible para el visitante: úsala cuando la pregunta pide un dato profesional de Derwing que no está en el conocimiento.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: { type: Type.STRING, description: 'Tema que falta, en pocas palabras (p. ej. "logros en AidPass").' }
      },
      required: ['topic']
    }
  }
];

export interface GeminiClientOptions {
  readonly apiKey: string;
  readonly sdkFactory?: GeminiSdkFactory;
  readonly timeoutMs?: number;
}

export class GeminiClient implements GeminiPort {
  private readonly apiKey: string;
  private readonly sdkFactory: GeminiSdkFactory;
  private readonly timeoutMs: number;

  constructor(options: GeminiClientOptions) {
    this.apiKey = options.apiKey;
    this.sdkFactory = options.sdkFactory ?? defaultSdkFactory;
    this.timeoutMs = options.timeoutMs ?? DEFAULTS.timeoutMs;
  }

  async *stream(input: GeminiInput, signal: AbortSignal): AsyncGenerator<GeminiChunk> {
    const abortSignal = AbortSignal.any([AbortSignal.timeout(this.timeoutMs), signal]);
    let response: AsyncIterable<GenerateContentResponse>;
    try {
      response = await this.sdkFactory(this.apiKey).generateContentStream(buildParams(input, abortSignal));
    } catch (error) {
      throw new GeminiUpstreamError(mapUpstreamError(error));
    }

    try {
      for await (const chunk of response) {
        if (isBlockedPromptFeedback(chunk.promptFeedback)) {
          yield { kind: 'blocked' };
          return;
        }
        const candidate = chunk.candidates?.[0];
        for (const part of candidate?.content?.parts ?? []) {
          if (typeof part.text === 'string' && part.text !== '' && part.thought !== true) {
            yield { kind: 'text', text: part.text };
          }
          if (part.functionCall?.name) {
            yield { kind: 'tool', name: part.functionCall.name, args: part.functionCall.args ?? {} };
          }
        }
        if (isBlockedFinishReason(candidate?.finishReason)) {
          yield { kind: 'blocked' };
          return;
        }
      }
    } catch (error) {
      throw new GeminiUpstreamError(mapUpstreamError(error));
    }
  }
}

function buildParams(input: GeminiInput, abortSignal: AbortSignal): GenerateContentParameters {
  return {
    model: input.model,
    contents: input.contents.map((c) => ({ role: c.role, parts: [{ text: c.text }] })),
    config: {
      systemInstruction: input.systemInstruction,
      maxOutputTokens: input.maxOutputTokens,
      thinkingConfig: { thinkingLevel: (input.thinkingLevel ?? DEFAULTS.thinkingLevel).toUpperCase() as ThinkingLevel },
      tools: [{ functionDeclarations: [...FUNCTION_DECLARATIONS] }],
      abortSignal
    }
  };
}
