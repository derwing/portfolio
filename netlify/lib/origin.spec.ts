import { describe, expect, it } from 'vitest';
import { isOriginAllowed, type OriginPolicy } from './origin';

const policy: OriginPolicy = { allowedOrigins: ['https://derwing-portfolio.netlify.app'], allowPreviewOrigins: false };
const PREVIEW = 'https://deploy-preview-1--derwing-portfolio.netlify.app';

describe('isOriginAllowed', () => {
  it('acepta el origen de producción de la lista', () => {
    expect(isOriginAllowed('https://derwing-portfolio.netlify.app', 'same-origin', policy)).toBe(true);
  });

  it('acepta un deploy preview que llama a su propia API sin configurar orígenes', () => {
    expect(isOriginAllowed(PREVIEW, 'same-origin', policy, `${PREVIEW}/api/chat`)).toBe(true);
  });

  it('acepta netlify dev en localhost cuando el origen coincide con la petición', () => {
    expect(isOriginAllowed('http://localhost:8888', 'same-origin', policy, 'http://localhost:8888/api/chat')).toBe(
      true
    );
  });

  it('rechaza un origen ajeno aunque la petición vaya al sitio', () => {
    expect(isOriginAllowed('https://evil.example', 'cross-site', policy, `${PREVIEW}/api/chat`)).toBe(false);
    expect(isOriginAllowed('https://evil.example', null, policy, `${PREVIEW}/api/chat`)).toBe(false);
  });

  it('rechaza un preview de otra rama sin ALLOW_PREVIEW_ORIGINS', () => {
    const other = 'https://deploy-preview-2--derwing-portfolio.netlify.app';
    expect(isOriginAllowed(other, 'same-origin', policy, `${PREVIEW}/api/chat`)).toBe(false);
    expect(isOriginAllowed(other, 'same-origin', { ...policy, allowPreviewOrigins: true })).toBe(true);
  });

  it('rechaza Sec-Fetch-Site distinto de same-origin aunque el Origin coincida', () => {
    expect(isOriginAllowed(PREVIEW, 'cross-site', policy, `${PREVIEW}/api/chat`)).toBe(false);
  });

  it('sin Origin solo acepta Sec-Fetch-Site same-origin', () => {
    expect(isOriginAllowed(null, 'same-origin', policy)).toBe(true);
    expect(isOriginAllowed(null, null, policy)).toBe(false);
  });

  it('ignora una URL de petición inválida', () => {
    expect(isOriginAllowed(PREVIEW, 'same-origin', policy, 'no-es-url')).toBe(false);
  });
});
