import { sanitizeLinkHref } from './link-sanitizer';

describe('sanitizeLinkHref', () => {
  it('acepta https y mailto', () => {
    expect(sanitizeLinkHref('https://github.com/x')).toBe('https://github.com/x');
    expect(sanitizeLinkHref('mailto:a@b.co')).toBe('mailto:a@b.co');
  });

  it('bloquea esquemas peligrosos, http, mayúsculas, relativas y control', () => {
    for (const href of [
      'javascript:alert(1)',
      'data:text/html,x',
      'http://example.com',
      'HTTPS://example.com',
      ' https://example.com',
      'java\tscript:alert(1)',
      '/ruta',
      '//example.com',
      'example.com',
      'https://',
      'mailto:',
      ''
    ]) {
      expect(sanitizeLinkHref(href)).withContext(href).toBeNull();
    }
  });
});
