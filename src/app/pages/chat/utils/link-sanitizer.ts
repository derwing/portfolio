// eslint-disable-next-line no-control-regex -- detecta espacios y caracteres de control a propósito
const UNSAFE_CHARS = /[\u0000-\u0020\u007f-\u009f\u2028\u2029]/;

/**
 * Devuelve el href si es seguro (`https:` o `mailto:` en minúsculas, sin espacios
 * ni caracteres de control); en otro caso `null`. Bloquea javascript:, data:,
 * http:, esquemas en mayúsculas y rutas relativas.
 */
export function sanitizeLinkHref(href: string): string | null {
  if (UNSAFE_CHARS.test(href)) {
    return null;
  }
  const isHttps = href.startsWith('https://');
  const isMailto = href.startsWith('mailto:');
  if (!isHttps && !isMailto) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (isHttps) {
    return url.protocol === 'https:' && url.hostname !== '' ? href : null;
  }
  return url.protocol === 'mailto:' && url.pathname !== '' ? href : null;
}
