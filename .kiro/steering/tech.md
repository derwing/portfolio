---
inclusion: always
---
# Stack técnico (estado real, según package.json)
| Pieza | Versión |
|---|---|
| Angular (core/router/forms...) | 21.2.x (NgModules, zone.js; `provideZoneChangeDetection()` explícito en `main.ts`) |
| Angular CLI / build-angular | 21.2.x (builder `@angular-devkit/build-angular:browser`, webpack) |
| Angular CDK | 21.2.x |
| PrimeNG | 21.1.10 (última MIT; PrimeNG 22+ exige licencia PrimeUI) |
| Tema PrimeNG | `@primeuix/themes` 2.0.x, preset Lara con primario teal, `providePrimeNG` en `app.module.ts` |
| PrimeFlex / PrimeIcons | 3.3.x / 7.0.x (PrimeIcons 8+ ya no es MIT) |
| @ngx-translate/core + http-loader | 16.0.x / 16.0.x |
| RxJS | 7.8 |
| TypeScript | 5.9.x |
| zone.js | 0.16.x |
| Tests | Karma + Jasmine (sin e2e) |
| Estilos | SCSS (por componente) + `src/styles.scss` + `src/theme-customizations.css` |
| Node | 20.19.x local (Angular 21 admite Node 20.19+, 22.12+ y 24) |
## Comandos
```bash
npm start            # ng serve (development)
npm run build        # ng build (production por defecto, outputPath dist/portfolio)
npm test             # ng test (Karma; usar --watch=false --browsers=ChromeHeadless en CI)
```
No existen scripts de lint, format ni e2e. No hay CI (`.github/workflows` ausente) ni configuración de deploy en el repo.

## Reglas
- Angular 21: el proyecto sigue en NgModules con `standalone: false` en los componentes existentes. No migrar a standalone, signals ni control flow sin que el dueño lo pida. Para código nuevo se pueden usar las APIs de 21, pero mantener coherencia con el resto.
- Angular 22 requiere Node ^22.22.3 o ^24.15 y PrimeNG 22 requiere licencia PrimeUI; no subir sin decisión explícita del dueño. Las subidas mayores se hacen de una en una con `ng update` y update.angular.dev.
- Instalar con `npm ci --legacy-peer-deps` si `npm ci` falla por peers (la cadena de actualización se hizo con ese flag).
- No instalar ni actualizar dependencias sin que el dueño lo pida. Antes de añadir una, justificar tamaño y mantenimiento.
- TypeScript estricto ya activo (`strict`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `strictTemplates`). No relajarlo.
- Presupuestos de build (angular.json): initial 500kb warning / 1mb error; estilo por componente 2kb/4kb. No subirlos para silenciar avisos.
- Entornos: `src/environments/environment(.prod).ts` solo contiene `production`. Nunca guardar secretos ahí.
