---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{html,scss,css},src/index.html,src/assets/**"
---
# Rendimiento, SEO y accesibilidad

## Objetivos (Lighthouse móvil, build production)
Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95. LCP < 2.5 s, CLS < 0.1, INP < 200 ms. Verificar con `npm run build` y Lighthouse sobre el build servido (p. ej. `npx http-server dist/portfolio`).

## Imágenes
- Usar `NgOptimizedImage` (estable): `<img ngSrc="assets/images/x.webp" width="600" height="400" alt="...">`; `priority` solo para la imagen LCP (hero).
- Imágenes en WebP (resueltas, `src/assets/images`: ~10.6 MB -> ~1.2 MB en las referenciadas). Los originales pesados están en `design-src/images/` (fuera del build). Para añadir una imagen: `convert in.png -resize 1000x1000\> -quality 80 -define webp:method=6 out.webp` (ImageMagick) y referenciar el `.webp`. Medir con `du -sh dist/portfolio`.
- Siempre `width`/`height` para evitar CLS; `loading="lazy"` en imágenes bajo el fold.
- `alt` descriptivo; `alt=""` si es decorativa. Hoy los íconos sociales dependen de `alt`; revisar.

## Carga
- Rutas lazy (ver `angular-best-practices.md`) para bajar el bundle inicial; respetar budgets de `angular.json`.
- Fuentes: `font-display: swap`, solo pesos usados (Sono 400/700). Considerar self-host.
- Cargar analytics con `async` y sin bloquear render (ya `async`). Quitar el kit FontAwesome si PrimeIcons basta.
- Animaciones: respetar `@media (prefers-reduced-motion: reduce)` (animate.css y carrusel).
- SSR/prerender: el sitio es SPA pura, lo que perjudica el SEO y los previews. Con Angular 21 la opción más rentable es prerender estático de las rutas (builder `application` con `prerender`, requiere migrar el builder) o `@angular/ssr`. No aplicar sin acuerdo del dueño.

## SEO
- `src/index.html` ya incluye title, description, canonical, Open Graph, Twitter card, theme-color, favicon, apple-touch-icon y JSON-LD `Person`. El dominio de producción es un placeholder (`https://portfolio.example.com`): `grep -rn portfolio.example.com src` (index.html, robots.txt, sitemap.xml, `services/seo.config.ts`) y reemplazar al decidir dominio.
- `SeoService` (`services/seo.service.ts`) aplica título, descripción, OG/Twitter, canonical y `<html lang>` por ruta (`data.seoKey` en `*.route.ts`) e idioma. Textos en `seo.<key>.title|description` de los 3 JSON. Para una ruta nueva: añadir `seoKey` en la ruta, el valor en `SeoKey`/`SEO_PATHS` y las claves i18n.
- `robots.txt`, `sitemap.xml`, `favicon.ico`, `favicon-32x32.png` y `apple-touch-icon.png` viven en `src/` y se copian por `angular.json` (assets). Imagen social: `src/assets/og-image.jpg` (1200x630).
- URLs con `PathLocationStrategy`: el hosting debe reescribir a `index.html` (fallback SPA).

## Accesibilidad (WCAG 2.2 AA)
- Un solo `<h1>` por página, jerarquía de encabezados sin saltos; landmarks `<header>`, `<nav>`, `<main>`, `<footer>`.
- Todo control operable con teclado, foco visible, orden lógico; botones de solo icono con `aria-label`.
- Contraste ≥ 4.5:1 en tema claro y oscuro (incluye `theme-customizations.css`).
- Enlace "saltar al contenido" al inicio.
- Texto de enlaces descriptivo (no "click aquí"); enlaces que abren pestaña nueva, indicarlo.
- Probar con axe DevTools o Lighthouse en ambos temas y los 3 idiomas.
