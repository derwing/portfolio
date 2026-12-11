import { isSupportedLanguage, resolveLanguage } from './language';

describe('language validation', () => {
  it('accepts only en, es and fr', () => {
    expect(isSupportedLanguage('en')).toBeTrue();
    expect(isSupportedLanguage('es')).toBeTrue();
    expect(isSupportedLanguage('fr')).toBeTrue();
    expect(isSupportedLanguage('de')).toBeFalse();
    expect(isSupportedLanguage('<script>')).toBeFalse();
    expect(isSupportedLanguage(null)).toBeFalse();
  });

  it('uses the stored language when valid', () => {
    expect(resolveLanguage('fr', 'es')).toBe('fr');
  });

  it('falls back to the next candidate when the stored value is invalid', () => {
    expect(resolveLanguage('xx', 'es')).toBe('es');
  });

  it('falls back to en when nothing is valid', () => {
    expect(resolveLanguage('xx', undefined)).toBe('en');
    expect(resolveLanguage(null)).toBe('en');
  });
});
