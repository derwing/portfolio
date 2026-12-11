/**
 * Configuración del backend leída de variables de entorno (ver tabla del design).
 * Los valores inválidos o ausentes caen al valor por defecto documentado; nunca lanza.
 * Los secretos (GEMINI_API_KEY, CHAT_IP_SALT, TURNSTILE_SECRET) solo se exponen a quien
 * llama a `loadConfig`/`readSecrets`; esta librería no los registra en logs.
 */

export type EnvSource = Readonly<Record<string, string | undefined>>;

export const THINKING_LEVELS = ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

/** Patrón de orígenes de deploy preview, activo solo con `ALLOW_PREVIEW_ORIGINS=true`. */
export const PREVIEW_ORIGIN_PATTERN = /^https:\/\/[a-z0-9-]+--derwing-portfolio\.netlify\.app$/;

export const DEFAULTS = {
  model: 'gemini-3.5-flash-lite',
  maxOutputTokens: 600,
  thinkingLevel: 'MINIMAL' as ThinkingLevel,
  timeoutMs: 25_000,
  allowedOrigins: ['https://derwing-portfolio.netlify.app'],
  allowPreviewOrigins: false,
  rateShortMax: 15,
  rateShortWindowSeconds: 300,
  rateDailyMax: 60,
  globalDailyCap: 200,
  questionSampleRate: 0.2,
  retentionCountersDays: 2,
  retentionSamplesDays: 30,
  retentionMetricsDays: 90,
  retentionGapsDays: 180
} as const;

export interface AppConfig {
  readonly model: string;
  readonly maxOutputTokens: number;
  readonly thinkingLevel: ThinkingLevel;
  readonly timeoutMs: number;
  readonly chatEnabled: boolean;
  readonly allowedOrigins: readonly string[];
  readonly allowPreviewOrigins: boolean;
  readonly rateShortMax: number;
  readonly rateShortWindowSeconds: number;
  readonly rateDailyMax: number;
  readonly globalDailyCap: number;
  readonly questionSampleRate: number;
  readonly retentionCountersDays: number;
  readonly retentionSamplesDays: number;
  readonly retentionMetricsDays: number;
  readonly retentionGapsDays: number;
  /** Fase 2: Turnstile se exige solo si hay secreto. Se expone el booleano, no el valor. */
  readonly turnstileEnabled: boolean;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return fallback;
  const value = Number(text);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

function parseRate(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw.trim());
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback;
}

function parseThinkingLevel(raw: string | undefined, fallback: ThinkingLevel): ThinkingLevel {
  if (raw === undefined) return fallback;
  const upper = raw.trim().toUpperCase();
  return (THINKING_LEVELS as readonly string[]).includes(upper) ? (upper as ThinkingLevel) : fallback;
}

function parseOrigins(raw: string | undefined): readonly string[] {
  if (raw === undefined) return DEFAULTS.allowedOrigins;
  const origins: string[] = [];
  for (const item of raw.split(',')) {
    const text = item.trim();
    if (text === '') continue;
    try {
      const url = new URL(text);
      if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost')) {
        origins.push(url.origin);
      }
    } catch {
      // origen inválido: se descarta
    }
  }
  return origins.length > 0 ? origins : DEFAULTS.allowedOrigins;
}

/** Solo el literal `true` (sin distinguir mayúsculas ni espacios) activa el Kill_Switch por entorno. */
export function isChatEnabledByEnv(env: EnvSource): boolean {
  return env['CHAT_ENABLED']?.trim().toLowerCase() === 'true';
}

function nonEmpty(raw: string | undefined, fallback: string): string {
  const text = raw?.trim();
  return text ? text : fallback;
}

/** Función pura: construye la configuración desde un objeto env inyectable. */
export function parseConfig(env: EnvSource): AppConfig {
  return {
    model: nonEmpty(env['GEMINI_MODEL'], DEFAULTS.model),
    maxOutputTokens: parsePositiveInt(env['GEMINI_MAX_OUTPUT_TOKENS'], DEFAULTS.maxOutputTokens),
    thinkingLevel: parseThinkingLevel(env['GEMINI_THINKING_LEVEL'], DEFAULTS.thinkingLevel),
    timeoutMs: parsePositiveInt(env['GEMINI_TIMEOUT_MS'], DEFAULTS.timeoutMs),
    chatEnabled: isChatEnabledByEnv(env),
    allowedOrigins: parseOrigins(env['ALLOWED_ORIGINS']),
    allowPreviewOrigins: env['ALLOW_PREVIEW_ORIGINS']?.trim().toLowerCase() === 'true',
    rateShortMax: parsePositiveInt(env['RATE_SHORT_MAX'], DEFAULTS.rateShortMax),
    rateShortWindowSeconds: parsePositiveInt(env['RATE_SHORT_WINDOW_SECONDS'], DEFAULTS.rateShortWindowSeconds),
    rateDailyMax: parsePositiveInt(env['RATE_DAILY_MAX'], DEFAULTS.rateDailyMax),
    globalDailyCap: parsePositiveInt(env['GLOBAL_DAILY_CAP'], DEFAULTS.globalDailyCap),
    questionSampleRate: parseRate(env['QUESTION_SAMPLE_RATE'], DEFAULTS.questionSampleRate),
    retentionCountersDays: parsePositiveInt(env['RETENTION_COUNTERS_DAYS'], DEFAULTS.retentionCountersDays),
    retentionSamplesDays: parsePositiveInt(env['RETENTION_SAMPLES_DAYS'], DEFAULTS.retentionSamplesDays),
    retentionMetricsDays: parsePositiveInt(env['RETENTION_METRICS_DAYS'], DEFAULTS.retentionMetricsDays),
    retentionGapsDays: parsePositiveInt(env['RETENTION_GAPS_DAYS'], DEFAULTS.retentionGapsDays),
    turnstileEnabled: nonEmpty(env['TURNSTILE_SECRET'], '') !== ''
  };
}

interface NetlifyGlobal {
  env?: { get(name: string): string | undefined };
}

const ENV_KEYS = [
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_MAX_OUTPUT_TOKENS',
  'GEMINI_THINKING_LEVEL',
  'GEMINI_TIMEOUT_MS',
  'CHAT_ENABLED',
  'CHAT_IP_SALT',
  'ALLOWED_ORIGINS',
  'ALLOW_PREVIEW_ORIGINS',
  'RATE_SHORT_MAX',
  'RATE_SHORT_WINDOW_SECONDS',
  'RATE_DAILY_MAX',
  'GLOBAL_DAILY_CAP',
  'QUESTION_SAMPLE_RATE',
  'RETENTION_COUNTERS_DAYS',
  'RETENTION_SAMPLES_DAYS',
  'RETENTION_METRICS_DAYS',
  'RETENTION_GAPS_DAYS',
  'TURNSTILE_SECRET'
] as const;

/**
 * Entorno de ejecución: `Netlify.env` (Functions v2) si existe, con `process.env` como respaldo
 * (tests, `netlify dev`).
 */
export function runtimeEnv(): EnvSource {
  const netlify = (globalThis as { Netlify?: NetlifyGlobal }).Netlify;
  const result: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) {
    result[key] = netlify?.env?.get(key) ?? process.env[key];
  }
  return result;
}

/** Wrapper de producción. */
export function loadConfig(): AppConfig {
  return parseConfig(runtimeEnv());
}

/** Secretos requeridos por otros módulos. Vacío o ausente se devuelve como `undefined`. */
export function readSecrets(env: EnvSource = runtimeEnv()): {
  readonly geminiApiKey: string | undefined;
  readonly ipSalt: string | undefined;
} {
  const key = env['GEMINI_API_KEY']?.trim();
  const salt = env['CHAT_IP_SALT']?.trim();
  return { geminiApiKey: key || undefined, ipSalt: salt || undefined };
}
