export const SUPPORTED_LANGUAGES = ['en', 'es', 'fr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';
export const LANGUAGE_STORAGE_KEY = 'portfolio-language';

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Returns the first supported language among the candidates (stored value, browser language), or `en`. */
export function resolveLanguage(...candidates: (string | null | undefined)[]): SupportedLanguage {
  const found = candidates.find((candidate) => isSupportedLanguage(candidate));
  return (found as SupportedLanguage | undefined) ?? DEFAULT_LANGUAGE;
}
