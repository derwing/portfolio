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
| Tests | Karma + Jasmine (38 tests, sin e2e) |
| Lint | ESLint 9 + angular-eslint 21 + typescript-eslint (flat config `eslint.config.js`) |
| Formato | Prettier 3 (`.prettierrc`, `.prettierignore`) |
| Estilos | SCSS (por componente) + `src/styles.scss` + `src/theme-customizations.css` |
| Node | Local 20.19.x. Netlify: Node 22 fijado en `.nvmrc` y `netlify.toml` (`NODE_VERSION = "22"`); `engines.node` = `^20.19.0 || >=22.12.0` |
## Comandos
```bash
npm start            # ng serve (development)
npm run build        # ng build (production por defecto, outputPath dist/portfolio)
npm test             # ng test (Karma; usar --watch=false --browsers=ChromeHeadless para una sola pasada)
npm run lint         # eslint sobre src/**/*.{ts,html}
npm run format       # prettier --write
npm run format:check # prettier --check (falla si hay archivos sin formatear)
```
No existen scripts e2e. No hay CI propio en el repo (`.github/workflows` ausente, a propósito): el despliegue lo hace Netlify (preview por PR y producción al hacer merge a `main`). No hay `netlify.toml` en el repo; si se añade, el comando de build podría encadenar `npm run lint && npm run format:check && npm run build` (y los tests si el entorno de build tiene Chrome), pero no se cambia sin acordarlo con el dueño.

## Deploy (Netlify)
- `netlify.toml` replica la config de la UI (build `npm run build`, publish `dist/portfolio`), fija `NODE_VERSION = "22"`, `NPM_FLAGS = "--legacy-peer-deps"` (el lock no pasa `npm ci` sin él) y el redirect SPA `/* -> /index.html 200`.
- `.nvmrc` contiene `22`. Una variable `NODE_VERSION` definida en la UI de Netlify tiene prioridad sobre `.nvmrc`; si existe, borrarla o ponerla en 22.
- Sin Node >=20.19/22.12 el Angular CLI 21 aborta el build (Netlify usaba v16.20.2 por defecto).

## Reglas
- Angular 21: el proyecto sigue en NgModules con `standalone: false` en los componentes existentes. No migrar a standalone, signals ni control flow sin que el dueño lo pida. Para código nuevo se pueden usar las APIs de 21, pero mantener coherencia con el resto.
- Angular 22 requiere Node ^22.22.3 o ^24.15 y PrimeNG 22 requiere licencia PrimeUI; no subir sin decisión explícita del dueño. Las subidas mayores se hacen de una en una con `ng update` y update.angular.dev.
- Instalar con `npm ci --legacy-peer-deps` si `npm ci` falla por peers (la cadena de actualización se hizo con ese flag).
- No instalar ni actualizar dependencias sin que el dueño lo pida. Antes de añadir una, justificar tamaño y mantenimiento.
- ESLint: `prefer-standalone`, `prefer-inject` y `template/prefer-control-flow` están desactivadas en `eslint.config.js` porque el proyecto sigue en NgModules; reactivarlas al migrar. Todo lo demás debe pasar sin errores; los `eslint-disable` puntuales llevan justificación.
- TypeScript estricto ya activo (`strict`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `strictTemplates`). No relajarlo.
- Presupuestos de build (angular.json): initial 500kb warning / 1.5mb error (el error subió de 1mb a 1.5mb con la migración a PrimeNG 21; hoy el initial pesa ~1.28 MB, por lo que el aviso de 500kb sigue apareciendo); estilo por componente 2kb/4kb. No subirlos más para silenciar avisos: reducir el bundle (lazy routes, quitar módulos PrimeNG no usados).
- Entornos: `src/environments/environment(.prod).ts` solo contiene `production`. Nunca guardar secretos ahí.

## Imágenes y diseño
- ImageMagick (`convert`) se usa localmente para generar WebP, favicon y `og-image.jpg`; no es dependencia del proyecto.
- `design-src/` guarda originales pesados fuera del build. `*.xcf` y `*OLD*` están en `.gitignore`.
- Lighthouse: `npm run build`, servir `dist/portfolio` (p. ej. `npx http-server dist/portfolio -g`) y `npx lighthouse http://localhost:8080 --only-categories=performance,accessibility,best-practices,seo`.
