import { sanitizeInternalPath, sanitizeLinkHref } from './link-sanitizer';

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

describe('sanitizeInternalPath', () => {
  it('acepta rutas internas del mismo origen', () => {
    expect(sanitizeInternalPath('/assets/cv/CV.pdf')).toBe('/assets/cv/CV.pdf');
  });

  it('rechaza rutas que podrían salir del origen o escapar', () => {
    for (const href of [
      '//evil.example/cv.pdf',
      'https://evil.example',
      'javascript:alert(1)',
      'assets/cv.pdf',
      '/assets/../secret',
      '/assets\\cv.pdf',
      '/assets/cv.pdf?x=1',
      '/assets/ cv.pdf',
      ''
    ]) {
      expect(sanitizeInternalPath(href)).withContext(href).toBeNull();
    }
  });

  it('el Markdown del modelo sigue sin aceptar rutas internas', () => {
    expect(sanitizeLinkHref('/assets/cv/CV.pdf')).toBeNull();
  });
});
