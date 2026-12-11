import { describe, expect, it } from 'vitest';
import { DEFAULTS, isChatEnabledByEnv, parseConfig, PREVIEW_ORIGIN_PATTERN, readSecrets } from './config';

describe('parseConfig', () => {
  it('usa los valores por defecto del diseño con un entorno vacío', () => {
    expect(parseConfig({})).toEqual({
      model: 'gemini-3.5-flash-lite',
      maxOutputTokens: 600,
      thinkingLevel: 'MINIMAL',
      timeoutMs: 25000,
      chatEnabled: false,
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
      retentionGapsDays: 180,
      turnstileEnabled: false
    });
  });

  it('lee valores válidos y normaliza el nivel de razonamiento a mayúsculas', () => {
    const config = parseConfig({
      GEMINI_MODEL: 'otro-modelo',
      GEMINI_MAX_OUTPUT_TOKENS: '800',
      GEMINI_THINKING_LEVEL: ' low ',
      CHAT_ENABLED: 'TRUE',
      ALLOWED_ORIGINS: 'https://a.example, http://localhost:8888',
      ALLOW_PREVIEW_ORIGINS: 'true',
      RATE_DAILY_MAX: '10',
      QUESTION_SAMPLE_RATE: '0',
      TURNSTILE_SECRET: 'x'
    });
    expect(config.model).toBe('otro-modelo');
    expect(config.maxOutputTokens).toBe(800);
    expect(config.thinkingLevel).toBe('LOW');
    expect(config.chatEnabled).toBe(true);
    expect(config.allowedOrigins).toEqual(['https://a.example', 'http://localhost:8888']);
    expect(config.allowPreviewOrigins).toBe(true);
    expect(config.rateDailyMax).toBe(10);
    expect(config.questionSampleRate).toBe(0);
    expect(config.turnstileEnabled).toBe(true);
  });

  it('valores inválidos caen al valor por defecto sin lanzar', () => {
    const config = parseConfig({
      GEMINI_MODEL: '  ',
      GEMINI_MAX_OUTPUT_TOKENS: 'abc',
      GEMINI_THINKING_LEVEL: 'ULTRA',
      GEMINI_TIMEOUT_MS: '-5',
      CHAT_ENABLED: 'yes',
      ALLOWED_ORIGINS: 'javascript:alert(1), http://evil.example, no-url',
      RATE_SHORT_MAX: '0',
      RATE_DAILY_MAX: '1.5',
      GLOBAL_DAILY_CAP: '',
      QUESTION_SAMPLE_RATE: '2',
      RETENTION_METRICS_DAYS: 'NaN'
    });
    expect(config).toEqual(parseConfig({}));
  });

  it('el patrón de previews acepta solo subdominios del sitio', () => {
    expect(PREVIEW_ORIGIN_PATTERN.test('https://deploy-preview-3--derwing-portfolio.netlify.app')).toBe(true);
    expect(PREVIEW_ORIGIN_PATTERN.test('https://evil.example/--derwing-portfolio.netlify.app')).toBe(false);
    expect(PREVIEW_ORIGIN_PATTERN.test('http://x--derwing-portfolio.netlify.app')).toBe(false);
    expect(DEFAULTS.thinkingLevel).toBe('MINIMAL');
  });
});

describe('isChatEnabledByEnv', () => {
  it('solo es true con CHAT_ENABLED=true', () => {
    expect(isChatEnabledByEnv({ CHAT_ENABLED: 'true' })).toBe(true);
    expect(isChatEnabledByEnv({ CHAT_ENABLED: 'false' })).toBe(false);
    expect(isChatEnabledByEnv({ CHAT_ENABLED: '1' })).toBe(false);
    expect(isChatEnabledByEnv({})).toBe(false);
  });
});

describe('readSecrets', () => {
  it('devuelve undefined si faltan o están vacíos', () => {
    expect(readSecrets({ GEMINI_API_KEY: ' ' })).toEqual({ geminiApiKey: undefined, ipSalt: undefined });
    expect(readSecrets({ GEMINI_API_KEY: 'k', CHAT_IP_SALT: 's' })).toEqual({ geminiApiKey: 'k', ipSalt: 's' });
  });
});
