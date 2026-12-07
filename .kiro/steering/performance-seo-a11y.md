---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{html,scss,css},src/index.html,src/assets/**"
---
# Rendimiento, SEO y accesibilidad

## Objetivos (Lighthouse móvil, build production)
Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95. LCP < 2.5 s, CLS < 0.1, INP < 200 ms. Verificar con `npm run build` y Lighthouse sobre el build servido (p. ej. `npx http-server dist/portfolio`).

## Imágenes
- Usar `NgOptimizedImage` (estable): `<img ngSrc="assets/images/x.webp" width="600" height="400" alt="...">`; `priority` solo para la imagen LCP (hero).
- Convertir a WebP/AVIF y redimensionar. **Hallazgo:** `src/assets/images` contiene PNG/JPG pesados (hero-background.png, background.jpg, unsplash jpg, capturas de proyectos). Medir con `du -sh src/assets/images/*` y reducir.
- Siempre `width`/`height` para evitar CLS; `loading="lazy"` en imágenes bajo el fold.
- `alt` descriptivo; `alt=""` si es decorativa. Hoy los íconos sociales dependen de `alt`; revisar.

## Carga
- Rutas lazy (ver `angular-best-practices.md`) para bajar el bundle inicial; respetar budgets de `angular.json`.
- Fuentes: `font-display: swap`, solo pesos usados (Sono 400/700). Considerar self-host.
- Cargar analytics con `async` y sin bloquear render (ya `async`). Quitar el kit FontAwesome si PrimeIcons basta.
- Animaciones: respetar `@media (prefers-reduced-motion: reduce)` (animate.css y carrusel).
- SSR/prerender: el sitio es SPA pura, lo que perjudica el SEO y los previews. Con Angular 21 la opción más rentable es prerender estático de las rutas (builder `application` con `prerender`, requiere migrar el builder) o `@angular/ssr`. No aplicar sin acuerdo del dueño.

## SEO
- `src/index.html` hoy solo tiene `<title>Portfolio</title>` y `lang="en"`. Añadir: `meta description`, `canonical`, Open Graph (`og:title`, `og:description`, `og:image` 1200x630, `og:url`, `og:type=website`), Twitter card, `theme-color`.
- Título y descripción por ruta con `Title`/`Meta` (las rutas ya tienen `data.pageTitle`; falta un servicio que lo aplique y traduzca).
- Actualizar `<html lang>` al cambiar idioma (`document.documentElement.lang`).
- Añadir `robots.txt`, `sitemap.xml` y datos estructurados JSON-LD `Person` en `src/assets`/`index.html`. Favicon actual: `favicon.ico` referenciado, pero el repo tiene `coding.ico` y `faviconOLD.ico`; verificar que `favicon.ico` exista.
- URLs con `PathLocationStrategy`: el hosting debe reescribir a `index.html` (fallback SPA).

## Accesibilidad (WCAG 2.2 AA)
- Un solo `<h1>` por página, jerarquía de encabezados sin saltos; landmarks `<header>`, `<nav>`, `<main>`, `<footer>`.
- Todo control operable con teclado, foco visible, orden lógico; botones de solo icono con `aria-label`.
- Contraste ≥ 4.5:1 en tema claro y oscuro (incluye `theme-customizations.css`).
- Enlace "saltar al contenido" al inicio.
- Texto de enlaces descriptivo (no "click aquí"); enlaces que abren pestaña nueva, indicarlo.
- Probar con axe DevTools o Lighthouse en ambos temas y los 3 idiomas.
