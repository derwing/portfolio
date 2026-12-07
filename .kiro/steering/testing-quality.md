---
inclusion: fileMatch
fileMatchPattern: "**/*.spec.ts,karma.conf.js,package.json,tsconfig*.json,.github/**"
---
# Testing y calidad

## Estado actual
- Karma + Jasmine con un `.spec.ts` por componente/servicio (la mayoría generados, probablemente solo "should create"). Sin cobertura mínima, sin e2e.
- **No hay ESLint, Prettier, husky/lint-staged, commitlint ni CI.** Solo `.editorconfig` (2 espacios, comillas simples en `.ts`).

## Reglas
- Línea base tras la actualización a Angular 21: 11 de 15 tests fallan (ya fallaban antes: los specs no configuran los providers de ngx-translate/PrimeNG). No es una regresión; al tocar un componente, arreglar su spec con `TranslateModule.forRoot()` y los providers necesarios.
- Todo cambio debe pasar: `npm run build` y `npx ng test --watch=false --browsers=ChromeHeadless`.
- Tests de comportamiento, no solo "should create": servicios (`ThemeService`, `StorageService`), renderizado de contenido traducido y alternancia de tema. Usar `TranslateModule.forRoot()` o un `TranslateTestingModule` en los specs.
- Un spec nuevo por cada componente/servicio nuevo. No borrar ni desactivar (`xit`, `fdescribe`) tests existentes.
- Mockear `localStorage`/`fetch`; no hacer llamadas de red reales.
- Cobertura objetivo propuesta: ≥ 70 % en servicios y lógica (`ng test --code-coverage`; `karma-coverage` ya instalado).

## Mejoras propuestas (requieren aprobación del dueño, instalan dependencias)
1. `ng add @angular-eslint/schematics` (con `@typescript-eslint`) y script `npm run lint`. Reglas clave: `no-explicit-any`, `prefer-inject` (cuando aplique), `@angular-eslint/template/accessibility-*`, `no-console`.
2. Prettier con `singleQuote: true`, `printWidth: 120` alineado con `.editorconfig`; script `format`.
3. GitHub Actions (`.github/workflows/ci.yml`): `npm ci` → lint → test headless → build → `npm audit --omit=dev`.
4. Playwright para un smoke e2e (home carga, cambio de idioma y tema).
5. Husky + lint-staged + commitlint.

## Commits
Conventional Commits en inglés o español, coherente: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `test:`, `perf:`. Mensaje corto en imperativo, un cambio lógico por commit. Nunca commitear `dist/`, `.angular/`, `node_modules/` (ya en `.gitignore`; `dist/` aparece en disco pero ignorado).

## README
Está desactualizado (dice CLI 14.0.2; real 21.2.x) y es la plantilla por defecto. Actualizar con: descripción, stack, comandos, URL de despliegue, capturas.
