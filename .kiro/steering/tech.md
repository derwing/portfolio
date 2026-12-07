---
inclusion: always
---
# Stack técnico (estado real, verificado en node_modules)

| Pieza | Versión instalada |
|---|---|
| Angular (core/router/forms...) | 15.2.10 |
| Angular CLI / build-angular | 15.2.x (builder `browser`, webpack) |
| PrimeNG | 15.4.1 (tema Lara light/dark en CSS, `primeng/resources/primeng.min.css`) |
| PrimeFlex / PrimeIcons | 3.3.x / 6.x |
| @ngx-translate/core + http-loader | 14 / 7 |
| RxJS | 7.8 |
| TypeScript | 4.9.5 |
| zone.js | 0.12 |
| Tests | Karma + Jasmine (sin e2e) |
| Estilos | SCSS (por componente) + `src/styles.scss` + `src/theme-customizations.css` |
| Node local | 20.x (Angular 15 soporta oficialmente 14/16/18; puede dar advertencias) |

## Comandos
```bash
npm start            # ng serve (development)
npm run build        # ng build (production por defecto, outputPath dist/portfolio)
npm test             # ng test (Karma; usar --watch=false --browsers=ChromeHeadless en CI)
```
No existen scripts de lint, format ni e2e. No hay CI (`.github/workflows` ausente) ni configuración de deploy en el repo.

## Reglas
- Angular 15.2: NO usar APIs de versiones posteriores (`signal()`, `computed()`, `@if/@for/@defer`, `takeUntilDestroyed`, `input()`, `provideRouter` con features nuevas de v17, esquemas `ng generate` de v17+). Si se propone subir de versión, hacerlo de una en una (15→16→17→18→19...) con `ng update` y consultar update.angular.dev.
- No instalar ni actualizar dependencias sin que el dueño lo pida. Antes de añadir una, justificar tamaño y mantenimiento.
- TypeScript estricto ya activo (`strict`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `strictTemplates`). No relajarlo.
- Presupuestos de build (angular.json): initial 500kb warning / 1mb error; estilo por componente 2kb/4kb. No subirlos para silenciar avisos.
- Entornos: `src/environments/environment(.prod).ts` solo contiene `production`. Nunca guardar secretos ahí.
