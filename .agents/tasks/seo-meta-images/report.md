# Reporte: SEO, meta tags, imágenes y enlaces

Rama `feat/seo-meta-images` (desde `chore/quality-tooling`/HEAD `14c4ed4`). Sin push.

## Lighthouse (móvil, build de producción servido con `http-server -g`, Lighthouse 12)
| Categoría | Antes | Después |
|---|---|---|
| Performance | 28-33 (3 corridas) | 15-38 (5 corridas, ver nota) |
| Accessibility | 76 | 93 |
| Best Practices | 96 | 96 |
| SEO | 67 | 100 |

Nota de Performance: no mejoró de forma medible. LCP ~11 s y FCP ~7 s en ambos (simulación 4G lenta + CPU 4x). Los peores valores "después" (15-16) vienen de un CLS intermitente de ~0.7 (toda la página se desplaza cuando aparece el contenido del hero tras el `setTimeout(1000)` y la carga de traducciones). Ese CLS ya existía (antes 0.08-0.11 en las mediciones, mismo código). El peso de red bajó de 11.1 MB a 2.7 MB. Para subir Performance hace falta reducir el bundle inicial (1.29 MB, ver abajo) y quitar los `setTimeout(1000)` de navbar/home; no se tocó por estar fuera de alcance.

## Imágenes
- Imágenes referenciadas por la app (60 archivos): 10 601 KB -> 1 252 KB en WebP (ahorro 9 349 KB, 88 %). Íconos sociales a 128 px, logos a 480 px, avatares a 480 px, capturas a 1000 px máx., calidad 80.
- `dist/portfolio`: 22 284 KB -> 6 004 KB. `src/assets`: 20 MB -> 3.7 MB.
- Originales (reemplazados y no referenciados pesados) movidos con `git mv` a `design-src/images/` (fuera del build). `*.xcf` y `faviconOLD.ico` salen del índice de git (`git rm --cached`) y se ignoran en `.gitignore`; los archivos locales siguen en disco.
- `git-hub-white` se queda en PNG (WebP salía más pesado).
- `NgOptimizedImage` en hero (con `priority`), logo del navbar e íconos sociales. Las imágenes dinámicas de carruseles (cursos/proyectos/recomendaciones) siguen con `<img>`/PrimeNG porque su tamaño de render no es fijo; los de proyectos llevan `loading="lazy"`.
- Herramienta: ImageMagick local (no se instalaron dependencias npm).

## Implementado
- `index.html`: title, description, canonical, Open Graph, Twitter card, theme-color (claro/oscuro), favicon (`favicon.ico` 16/32/48 y PNG 32), `apple-touch-icon.png`, JSON-LD `Person` (nombre, rol, GitHub, LinkedIn, Twitter). Sin teléfono ni correo.
- `SeoService` + `seo.config.ts`: título/description/OG/Twitter/canonical/`<html lang>` por ruta (`seoKey`) e idioma; textos `seo.*` en en/es/fr.
- `robots.txt`, `sitemap.xml`, `og-image.jpg` (1200x630, generada con el ícono `coding.png`, nombre y rol) copiados por `angular.json`.
- `rel="noopener noreferrer"` en todos los `target="_blank"`.
- `portfolio-language` validado con `resolveLanguage` (en/es/fr); también se valida el idioma del navegador (antes un idioma como `de` rompía las traducciones).
- A11y: un solo `<h1>` por página (hero en home; placeholders de `/projects` y `/education` ahora muestran un `<h1>` con el nombre de la sección traducido en lugar de "projects works!" / "education works! 321"), `<main>`, enlace "saltar al contenido", `aria-label` en botón de tema, WhatsApp móvil y flechas de carruseles, alt traducibles en hero/logo/redes, alt vacío en imágenes decorativas, foco visible en enlaces, `h5` de secciones con `role="heading" aria-level="2"`, ítems del menú de idioma con `href="#"` + `preventDefault` (SEO `crawlable-anchors`), navbar sin `display:none` previo a su carga.
- Tests: 28 -> 38 (SeoService, validación de idioma, AppComponent con idioma almacenado inválido).

## Recomendación: prerender
Pros: HTML con contenido y meta por ruta sin ejecutar JS (mejor para crawlers y previews de LinkedIn/WhatsApp, que hoy ven solo los meta estáticos de `index.html`); FCP/LCP mejores. Contras: exige migrar de `@angular-devkit/build-angular:browser` al builder `application` (cambio de build y posibles ajustes en polyfills/assets/budgets); hay que proteger código que usa `window`/`localStorage`/`document` (AppComponent, tema, navbar); i18n por `localStorage` no se refleja en el HTML prerenderizado (saldría en un idioma fijo); el sitio tiene solo 3 rutas, así que el beneficio de SEO es acotado. Sugerencia: antes de prerender, bajar el bundle y quitar los `setTimeout`; si los previews sociales importan, prerender de `/` con idioma por defecto es el mínimo útil. Decisión del dueño.

## Decisiones abiertas para el dueño
1. **Dominio de producción**: placeholder `https://portfolio.example.com` en `index.html`, `robots.txt`, `sitemap.xml` y `services/seo.config.ts` (`grep -rn portfolio.example.com src`). Los previews sociales y canonical no son válidos hasta cambiarlo. En Netlify también sirve `https://<sitio>.netlify.app`.
2. **og:image**: generada con el ícono del puzzle y texto; no usa foto. Confirmar o reemplazar `src/assets/og-image.jpg` (1200x630).
3. **Contenido de `/projects` y `/education`**: siguen sin contenido real (solo `<h1>`). `/projects` y `/education` no están enlazadas en el menú (el menú apunta a `#section4`).
4. **Prerender/SSR**: ver recomendación.
5. **Teléfono en el enlace de WhatsApp** (`navbar.component.html`, `wa.me/+57...`): la regla de producto pide no publicar teléfono. No se cambió; decidir si se mantiene.
6. Twitter en `sameAs`/enlaces: el dominio ahora es `x.com`; los enlaces actuales usan `twitter.com`.

## Problemas de contraste (Lighthouse/axe, tema claro; requieren decisión de diseño, no se cambió la identidad visual)
- Botones "leer más" de experiencia (`p-button-text`): `#14b8a6` sobre `#f1f5f9`, 2.27:1. Pedido 4.5:1 (primario más oscuro, p. ej. teal-700).
- `small.text-color-secondary` (`#64748b` sobre `#f1f5f9`): 4.34:1, cerca (usar slate-600 `#475569`).
- Texto `#334155` sobre fondo `bg-cyan-500` (`#06b6d4`): 4.26:1 en work-areas y cabecera de cursos.
- Texto blanco (`text-white`) sobre `bg-indigo-200` (`#c7d2fe`) en la cabecera móvil de proyectos: 1.49:1 (no legible).
- El tema oscuro no se auditó automáticamente.

## Pendiente conocido (no resuelto)
- `aria-hidden-focus`: los ítems inactivos de los carruseles PrimeNG tienen enlaces enfocables dentro de contenedores `aria-hidden`. Es comportamiento de PrimeNG; mitigar requeriría `inert` en ítems.
- `image-aspect-ratio` en imágenes de cursos (`p-image` solo con `height`).
- `valid-source-maps` (Best Practices) en el build de producción.
- Bundle inicial 1.29 MB (presupuesto de aviso 500 kB): rutas lazy y quitar módulos PrimeNG no usados.
- FontAwesome kit, animate.css y Google Fonts siguen por CDN sin SRI (ver `security.md`).
- Los íconos de "áreas de trabajo" vienen de `cdn-icons-png.flaticon.com` (externo, sin optimizar).
