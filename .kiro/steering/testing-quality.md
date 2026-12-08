---
inclusion: fileMatch
fileMatchPattern: "**/*.spec.ts,karma.conf.js,package.json,tsconfig*.json,.github/**"
---
# Testing y calidad

## Estado actual
- Karma + Jasmine con un `.spec.ts` por componente/servicio (38 tests, todos en verde). Sin cobertura mínima, sin e2e.
- ESLint (`npm run lint`) y Prettier (`npm run format`, `npm run format:check`) configurados. `.editorconfig` (2 espacios, comillas simples en `.ts`) y `.prettierrc` deben mantenerse alineados.
- No hay husky/lint-staged ni commitlint. No hay CI propio a propósito: Netlify despliega el preview por PR y producción al hacer merge a `main`.

## Reglas
- Los specs de componentes usan `TESTING_IMPORTS` y `TESTING_PROVIDERS` de `src/testing/testing-providers.ts` (TranslateModule con loader vacío, PrimengModule, RouterTestingModule, `providePrimeNG()`, animaciones noop). No duplicar esa configuración en cada spec.
- Todo cambio debe pasar: `npm run lint`, `npm run format:check`, `npx ng test --watch=false --browsers=ChromeHeadless` y `npm run build`.
- Tests de comportamiento, no solo "should create": servicios (`ThemeService`, `StorageService`), renderizado de contenido traducido y alternancia de tema. Usar el helper compartido en los specs.
- Un spec nuevo por cada componente/servicio nuevo. No borrar ni desactivar (`xit`, `fdescribe`) tests existentes.
- Mockear `localStorage`/`fetch`; no hacer llamadas de red reales.
- Cobertura objetivo propuesta: ≥ 70 % en servicios y lógica (`ng test --code-coverage`; `karma-coverage` ya instalado).

## Mejoras propuestas (requieren aprobación del dueño, instalan dependencias)
1. Que el build de Netlify corra `npm run lint`, `npm run format:check` y los tests antes de `npm run build` (sin GitHub Actions).
2. Playwright para un smoke e2e (home carga, cambio de idioma y tema).
3. Husky + lint-staged + commitlint.
4. Reactivar `prefer-standalone`, `prefer-inject` y `prefer-control-flow` si el dueño decide migrar.

## Commits
Conventional Commits en inglés o español, coherente: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `test:`, `perf:`. Mensaje corto en imperativo, un cambio lógico por commit. Nunca commitear `dist/`, `.angular/`, `node_modules/` (ya en `.gitignore`; `dist/` aparece en disco pero ignorado).

## README
Está desactualizado (dice CLI 14.0.2; real 21.2.x) y es la plantilla por defecto. Actualizar con: descripción, stack, comandos, URL de despliegue, capturas.
