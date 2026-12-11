# Informe final: actualización Angular / PrimeNG

## Versiones finales (rama chore/upgrade-angular-primeng)
Angular 21.2.27 (CLI 21.2.x, CDK 21.2.x), PrimeNG 21.1.10 (MIT), @primeuix/themes 2.0.3, PrimeIcons 7.0, PrimeFlex 3.3.1, ngx-translate core/http-loader 16.0.x, RxJS 7.8, TypeScript 5.9.3, zone.js 0.16.3. Antes: Angular 15.2.10, PrimeNG 15.4.1, TS 4.9.5.
Angular 22 / PrimeNG 22 no se aplicó: requiere Node 22.22.3+ y licencia PrimeUI (PrimeNG 22 deja de ser MIT).

## Commits (git log b7aafb1..HEAD)
- ec503ff chore: update kiro steering for new versions
- c1b2543 chore: update typescript config and add project steering documentation
- de37633 → 21.2.27 / 21.1.10; b0ba098 → 20.3.36 / 20.4.0; 8210887 → 19.2.25 / 19.1.4; 6f32c71 → 18.2.14 / 18.0.2; 3666071 → 17.3.12 / 17.18.15; a6b6dac → 16.2.12 / 16.9.1

## Breaking changes tratados
- v18: tema CSS → `providePrimeNG` + preset Lara (teal), `darkModeSelector: '.dark-mode'`; capa de compatibilidad PrimeFlex en `theme-customizations.css`; se quitó `<link id="app-theme">`.
- v19: `PrimeNGConfig` → `PrimeNG`; `standalone: false` añadido a 11 componentes; tsconfig `moduleResolution: bundler`.
- v20: `browserTarget` → `buildTarget`; `DOCUMENT` importado desde `@angular/core`.
- v21: `@primeng/themes` → `@primeuix/themes`; `provideZoneChangeDetection()` explícito en `main.ts`.
- Rechazadas: standalone, control flow, builder `application`.

## npm audit
Antes: 87 (5 low, 40 moderate, 37 high, 5 critical). Después: 34 (21 moderate, 12 high, 1 critical). `npm audit --omit=dev`: 0 vulnerabilidades en producción. Las restantes son de herramientas de build/test (karma, socket.io, webpack-dev-server/sockjs, tar, etc.), sin impacto en el bundle publicado. Detalle: audit-after.txt.

## Resultados
- Install: `rm -rf node_modules && npm ci --legacy-peer-deps` OK.
- Build: `ng build` OK (solo el aviso de presupuesto ya existente).
- Tests: `ng test --watch=false --browsers=ChromeHeadless`: 4 OK, 11 de 15 fallan. Los commits de los saltos indican que es la misma línea base (specs sin providers de ngx-translate/PrimeNG); no se arregló por estar fuera de alcance.
- Serve: `ng serve` compila y responde 200 (puerto 4300), detenido después.

## Comparación visual (Chrome headless, original b7aafb1 vs actual, claro y oscuro)
Corregido tras la revisión final (commit `fix: restore avatar ring...`):
- Aro degradado animado de recomendaciones: restaurado en `theme-customizations.css` (`--viva-*`, `@property --a`, `.gradient`, `@keyframes`).
- Botón de tema: `p-button-warning` pasó a `p-button-warn` (PrimeNG 21); vuelve a ser naranja en claro, como el original.
- Indicadores de carrusel: de nuevo barras de 2rem x 0.5rem.
- Work Experience: `--surface-ground` ahora es `surface-100` (claro) y `surface-900` (oscuro) en vez de blanco.
- Tema oscuro: los tokens de compatibilidad se redefinen también en `body.dark-mode`, `body` usa `--text-color` y el menubar usa el color de texto oscuro-modo. Textos de navbar y experiencia vuelven a ser legibles; capturas en `shots/`.
Pendiente menor: en modo oscuro las tarjetas de carrusel siguen blancas (no se verificó contra el original oscuro píxel a píxel). Otros idiomas no se revisaron (solo cambian textos). La página education muestra el placeholder previo.
## Librerías sin versión compatible / pendientes
- PrimeNG 22 y PrimeIcons 8: licencia PrimeUI (no MIT). Opción: quedarse en 21.1.10/7.0 o aceptar la licencia Community.
- Angular 22: exige Node ^22.22.3 / ^24.15 (hay nvm con 22.22.3).
- ngx-translate 17/18 y PrimeFlex 4 no se adoptaron para no cambiar API ni aspecto.
- Pendientes: tests rotos, `rel="noopener noreferrer"` en enlaces, `ThemeService.switchTheme` sin efecto, HttpClient duplicado, presupuesto de bundle.
