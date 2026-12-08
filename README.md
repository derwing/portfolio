# Portfolio

Portafolio personal de Derwing Medina (SPA). Muestra experiencia, estudios, proyectos, cursos y recomendaciones, en inglés, español y francés, con tema claro/oscuro.

## Stack
Angular 21.2 (NgModules, zone.js), PrimeNG 21.1 con tema Lara (primario teal), PrimeFlex, PrimeIcons, ngx-translate 16, RxJS 7.8, TypeScript 5.9, SCSS. Tests con Karma + Jasmine, lint con ESLint 9 y formato con Prettier 3.

## Requisitos
Node `^20.19.0 || >=22.12.0` (Netlify usa Node 22, fijado en `.nvmrc` y `netlify.toml`).

## Comandos
```bash
npm ci --legacy-peer-deps   # instalar (el lock necesita --legacy-peer-deps)
npm start                   # servidor de desarrollo
npm run build               # build de producción en dist/portfolio
npm test -- --watch=false --browsers=ChromeHeadless
npm run lint
npm run format:check        # npm run format para corregir
```

## Estructura
```
src/app/
  services/   theme, storage, language (validación de idioma), seo (título/meta por ruta)
  shared/     navbar, módulos compartidos
  pages/      home, education, projects y secciones del home
src/assets/   i18n (en, es, fr), images (WebP), og-image.jpg
src/          index.html, robots.txt, sitemap.xml, favicon.ico, apple-touch-icon.png
design-src/   imágenes originales fuera del build
```
Los textos visibles van en `src/assets/i18n/*.json` (en, es y fr siempre juntos).

## SEO
`SeoService` actualiza título, descripción, Open Graph, Twitter, canonical y `<html lang>` según ruta e idioma. El dominio de producción es `https://derwing-portfolio.netlify.app` (constante SITE_URL en `seo.config.ts`, también en index.html, robots.txt y sitemap.xml).

## Despliegue (Netlify)
`netlify.toml` define build `npm run build`, publish `dist/portfolio`, `NODE_VERSION = "22"`, `NPM_FLAGS = "--legacy-peer-deps"` y el redirect SPA `/* -> /index.html 200`. Cada PR genera un deploy preview y el merge a `main` despliega a producción.
