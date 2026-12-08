---
inclusion: fileMatch
fileMatchPattern: "**/*.spec.ts,karma.conf.js,vitest.config.ts,package.json,tsconfig*.json,.github/**"
---
# Testing y calidad

## Estado actual
- Dos runners: **Karma + Jasmine** para `src/` (190 tests, incluye `src/shared/chat-contract`) y **Vitest** para `netlify/` (150 tests, `npm run test:server`, cobertura de líneas ≈ 91 % con umbral ≥ 70 %). Sin e2e.
- **fast-check** para propiedades (parser Markdown, validación del contrato, Link_Table, rate limit, etc.), con la anotación `**Validates: Requirements X.Y**` del spec.
- ESLint (`npm run lint`) y Prettier (`npm run format`, `npm run format:check`) configurados. `.editorconfig` (2 espacios, comillas simples en `.ts`) y `.prettierrc` deben mantenerse alineados.
- No hay husky/lint-staged ni commitlint. No hay CI propio a propósito: Netlify despliega el preview por PR y producción al hacer merge a `main`.

## Reglas
- Los specs de componentes usan `TESTING_IMPORTS` y `TESTING_PROVIDERS` de `src/testing/testing-providers.ts` (TranslateModule con loader vacío, PrimengModule, RouterTestingModule, `providePrimeNG()`, animaciones noop). No duplicar esa configuración en cada spec.
- Todo cambio debe pasar, con `nvm use 22`: `npm run lint`, `npm run format:check`, `npx ng test --watch=false --browsers=ChromeHeadless`, `npm run test:server`, `npm run build` y `npm run check:bundle`.
- Los specs de `netlify/` van junto al código (`netlify/lib/*.spec.ts`), usan `netlify/lib/testing/fake-blob-store.ts` y no llaman a Gemini ni a la red. Los de `src/` usan Karma.
- Tests de comportamiento, no solo "should create": servicios (`ThemeService`, `StorageService`), renderizado de contenido traducido y alternancia de tema. Usar el helper compartido en los specs.
- Un spec nuevo por cada componente/servicio nuevo. No borrar ni desactivar (`xit`, `fdescribe`) tests existentes.
- Mockear `localStorage`/`fetch`; no hacer llamadas de red reales.
- Cobertura: ≥ 70 % de líneas en `netlify/` (aplicado por Vitest); en `src/` objetivo ≥ 70 % en servicios y lógica (`ng test --code-coverage`).
- La Evaluation_Suite (`netlify/evaluation/run-eval.mts`) es manual, llama al modelo real y no corre en CI ni en `npm test`.

## Mejoras propuestas (requieren aprobación del dueño, instalan dependencias)
1. Que el build de Netlify corra `npm run lint`, `npm run format:check` y los tests antes de `npm run build` (sin GitHub Actions).
2. Playwright para un smoke e2e (home carga, cambio de idioma y tema).
3. Husky + lint-staged + commitlint.
4. Reactivar `prefer-standalone`, `prefer-inject` y `prefer-control-flow` si el dueño decide migrar.

## Commits
Conventional Commits en inglés o español, coherente: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `test:`, `perf:`. Mensaje corto en imperativo, un cambio lógico por commit. Nunca commitear `dist/`, `.angular/`, `node_modules/` (ya en `.gitignore`; `dist/` aparece en disco pero ignorado).

