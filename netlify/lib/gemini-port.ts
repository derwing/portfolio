export interface GeminiContent {
  readonly role: 'user' | 'model';
  readonly text: string;
}

export interface GeminiInput {
  readonly systemInstruction: string;
  readonly contents: readonly GeminiContent[];
  readonly model: string;
  readonly maxOutputTokens: number;
  readonly thinkingLevel?: string;
}

/**
 * Un chunk de Gemini puede traer texto, una o varias functionCalls, o solo un
 * `finishReason` (spike S2). El adaptador lo aplana: emite un `GeminiChunk` por
 * cada parte de texto y por cada functionCall, y `blocked` si hay bloqueo de
 * seguridad. Un chunk que solo trae `finishReason` normal no emite nada.
 */
export type GeminiChunk =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'tool'; readonly name: string; readonly args: Record<string, unknown> }
  | { readonly kind: 'blocked' };

export interface GeminiPort {
  stream(input: GeminiInput, signal: AbortSignal): AsyncIterable<GeminiChunk>;
}
