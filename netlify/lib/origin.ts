/**
 * Configuración mínima para validar el origen. Es estructural: `config.ts` puede
 * pasar su objeto completo sin acoplarse a este módulo.
 */
export interface OriginPolicy {
  /** Orígenes exactos permitidos, p. ej. `https://derwing-portfolio.netlify.app`. */
  readonly allowedOrigins: readonly string[];
  /** Acepta `https://deploy-preview-N--derwing-portfolio.netlify.app` y branch deploys. */
  readonly allowPreviewOrigins: boolean;
}

// Etiqueta de Netlify (deploy-preview-N, nombre de rama o id de deploy) + `--` + sitio.
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9][a-z0-9-]*--derwing-portfolio\.netlify\.app$/;

function isPreviewOrigin(origin: string): boolean {
  return PREVIEW_ORIGIN.test(origin);
}

/**
 * Decide si una petición puede usar la API.
 * - `Sec-Fetch-Site` presente y distinto de `same-origin`: rechazo.
 * - `Origin` presente: debe estar en la lista exacta o, si se habilita, ser un preview.
 * - Sin `Origin`: solo se acepta con `Sec-Fetch-Site: same-origin`.
 */
export function isOriginAllowed(
  origin: string | null | undefined,
  secFetchSite: string | null | undefined,
  policy: OriginPolicy
): boolean {
  const site = secFetchSite?.trim().toLowerCase();
  if (site && site !== 'same-origin') {
    return false;
  }
  if (origin !== null && origin !== undefined && origin !== '') {
    if (policy.allowedOrigins.includes(origin)) {
      return true;
    }
    return policy.allowPreviewOrigins && isPreviewOrigin(origin);
  }
  return site === 'same-origin';
}
