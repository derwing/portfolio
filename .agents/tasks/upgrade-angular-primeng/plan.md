# Plan: actualizar Angular 15.2 + PrimeNG 15.4 (rama `chore/upgrade-angular-primeng`)

Datos verificados con `npm view` el día de la investigación. Documentación de PrimeNG (primeng.dev/guides/migration) no devolvió contenido; en cada salto el coder debe leer la guía oficial de Angular (update.angular.dev) y las notas de migración de PrimeNG del salto correspondiente, y contrastar con lo que realmente exporta `node_modules/primeng`.

## Hallazgos que cambian el plan

1. **Node.** Instalado por defecto: `v20.19.3` (también hay nvm con 16.20.2, 18.20.8, 22.6.0, 22.22.2, 22.22.3).
   Requisitos `engines` de @angular/core: 16 `^16.14||>=18.10`; 17 `^18.13||>=20.9`; 18 y 19 `^18.19.1||^20.11.1||>=22`; 20 y 21 `^20.19||^22.12||>=24`; **22 `^22.22.3||^24.15||>=26`**.
   Con Node 20.19.3 se llega hasta Angular 21. Angular 22 exige `nvm use 22.22.3` (ya instalado). No hace falta instalar nada.
2. **Licencia de PrimeNG 22.** PrimeNG ≤21.x es MIT (verificado en LICENSE.md de 20.4.0 y 21.1.10). PrimeNG 22.x pasa a licencia PrimeUI con **clave de licencia obligatoria** (dependencia `@primeui/license-manager`; "A valid license key is required"; sin clave puede mostrar un aviso). La Community License es gratuita para individuos, pero exige renovación anual confirmando elegibilidad. `primeicons` 8.x tiene la misma licencia; `primeicons` 7.0.0 es MIT. PrimeNG 22 además añade la dependencia `@primeicons/angular`.
3. **Compatibilidad PrimeNG ↔ Angular (peerDependencies reales):** primeng 16 → ng ^16.2; 17 → ng 17||18; 18 → ng 17||18; 19 → ng 19; 20 → ng 20; 21 → ng 21; 22 → ng ^22.1. No hay PrimeNG compatible con Angular 22 que sea MIT.
4. **Árbol de trabajo sucio.** `git status` muestra 173 archivos modificados que son solo cambio de modo (644→755, `git diff --summary` no muestra otra cosa) más `.agents/` y `.kiro/` sin seguir. Para que los commits por salto no arrastren esos cambios: `git config core.fileMode false` (local al repo, reversible) y hacer `git add` solo de rutas explícitas (`package.json package-lock.json angular.json tsconfig*.json src ...`), nunca `git add -A`.
5. **npm audit antes:** 87 vulnerabilidades (5 low, 40 moderate, 37 high, 5 critical); salida en `.agents/tasks/upgrade-angular-primeng/audit-before.txt`.
6. **Librerías sin versión compatible:** ninguna bloquea hasta Angular 21. `@ngx-translate/*` 15–18 soportan Angular ≥16/≥18. Con Angular 22 el único bloqueo es la licencia de PrimeNG 22 (ver decisión abierta).

## Decisión recomendada (abierta para el usuario)

- **Objetivo base: Angular 21.2.x + PrimeNG 21.1.10** (MIT, sin clave, Node 20.19.3 válido). Se llega con 6 saltos (16→21).
- **Salto opcional 22: Angular 22.3.2 + PrimeNG 22.1.6**, solo si el usuario acepta la licencia PrimeUI Community (clave + renovación anual) y usar Node 22.22.3. Es el "más reciente estable", pero añade un requisito legal/operativo. El coder **no** ejecuta el salto 22 sin respuesta: tras el commit del salto 21 debe enviar `send_message` severity `warning` pidiendo la decisión.
- Alternativa si se rechaza 22: quedarse en 21 (con soporte LTS de Angular 21 y PrimeNG 21 MIT).

## Preparación (antes del salto 16)

- [ ] 0. `cd /home/derwing/Workspace/Github/portfolio && git branch --show-current` debe ser `chore/upgrade-angular-primeng`. Ejecutar `git config core.fileMode false`. Confirmar `git status --short` sin los 173 cambios de modo. Confirmar línea base: `npm ci` (o `npm install`), `npx ng build` y `npx ng test --watch=false --browsers=ChromeHeadless` (hay `src/app/**/*.spec.ts`; si no hay Chrome, anotarlo y usar solo build). Guardar resultado en findings.
  Baseline commit: `git add package.json package-lock.json` solo si cambian; no hace falta commit si nada cambia.
  Verify: build de producción termina sin errores en Angular 15.

## Reglas comunes de cada salto

- Un salto = una versión mayor: `npx ng update @angular/core@N @angular/cli@N` (en el primer comando de cada salto, con árbol limpio; ng update exige commit previo) → aceptar migraciones oficiales. Si `ng update` ofrece migrar a control flow, standalone, `application` builder o signals: **rechazar** (fuera de alcance).
- Después ajustar paquetes no gestionados por ng update con `npm install <pkg>@<ver>` (primeng, primeicons, primeflex, @ngx-translate/*, zone.js, typescript, rxjs, @angular-devkit/build-angular, jasmine/karma si lo piden las peer deps).
- Verificar: `npm ls 2>&1 | grep -i "invalid\|ERESOLVE"` sin salida (no usar `--force` ni `--legacy-peer-deps`), `npx ng build` (prod) sin errores, `npx ng test --watch=false --browsers=ChromeHeadless` pasa, `npx ng serve` arranca y la página `/` se revisa en claro y oscuro.
- Commit local por salto: `git add package.json package-lock.json angular.json tsconfig*.json src` (más cualquier archivo tocado) y `git commit -m "chore: upgrade to Angular N + PrimeNG M"`. Nunca push.
- Si un salto no compila tras corregir lo razonable, no avanzar: `send_message` warning con el error.

## Saltos

### Salto 1: Angular 16
- `@angular/*` ~16.2.12; `@angular/cli` ~16.2.16; `@angular-devkit/build-angular` ^16.2.16.
- TypeScript ~5.1.6 (peer de compiler-cli 16: `>=4.9.3 <5.2`); zone.js ~0.13.3; rxjs ~7.8.x (sin cambio).
- PrimeNG 16.9.1 (peer ng ^16.2, zone ~0.13); primeicons ^7.0.0 (MIT; en lugar de 6.0.1, o mantener 6.0.1 si algo cambia visualmente); primeflex ^3.3.1 sin cambio.
- `@ngx-translate/core` ^15.0.0 y `@ngx-translate/http-loader` ^8.0.0 (los actuales 14/7 no declaran peer ≥16 pero funcionan; 15/8 sí exigen Angular ≥16). `TranslateHttpLoader(http, prefix, suffix)` y `TranslateModule.forRoot` siguen igual en 15/8.
- Node: 20.19.3 (requisito 16.14+/18.10+).
- Breaking esperados: PrimeNG 16 mantiene `primeng/resources/themes/lara-*-teal/theme.css` y `primeng.min.css` (rutas actuales de `angular.json`/`src/theme-lara-*.css` siguen válidas). Ver cambios de estilo en `p-dialog`, `p-image`, `p-carousel`, `p-timeline`. `ng update` migra `browserTarget`.
- Archivos probables: `package.json`, `angular.json`, `tsconfig.json`.

### Salto 2: Angular 17
- `@angular/*` ~17.3.12; cli ~17.3.17; build-angular ^17.3.17.
- TypeScript ~5.4.5 (peer `>=5.2 <5.5`); zone.js ~0.14.10; rxjs ~7.8.x.
- PrimeNG 17.18.15 (peer ng 17||18, zone ~0.14); primeicons ^7.0.0; primeflex ^3.3.1.
- `@ngx-translate/core` ^15.0.0 / `http-loader` ^8.0.0 (mantener; 16.x/17 aceptan ≥16 pero no aportan).
- Node: 20.19.3 (requisito `^18.13||>=20.9`).
- Breaking: PrimeNG 17 introduce el nuevo sistema de temas pero conserva `primeng/resources/themes/*` (temas "lara-light-teal"/"lara-dark-teal" siguen existiendo): **no migrar tema aquí**, mantener el esquema de `<link id="app-theme">`. Rechazar migración a control flow / `application` builder.

### Salto 3: Angular 18 + PrimeNG 18 (migración de tema a design tokens)
- `@angular/*` ~18.2.14; cli ~18.2.21; build-angular ^18.2.21.
- TypeScript ~5.5.4 (peer `>=5.4 <5.6`); zone.js ~0.14.10 (ng18 acepta ~0.14.10); rxjs ~7.8.x.
- PrimeNG 18.0.2 (peer ng 17||18); **`@primeng/themes` 18.0.2** (nuevo, MIT); primeicons ^7.0.0; primeflex ^3.3.1.
- `@ngx-translate/core` ^16.0.4 / `http-loader` ^16.0.1 (peers `>=16`; v17+ y 18 exigen ng ≥18 pero mantener 15/8 es válido; elegir 16.x solo si 15/8 falla).
- Node: 20.19.3 (requisito `^18.19.1||^20.11.1||>=22`).
- **Migración de temas (aquí, porque `providePrimeNG` y styled mode llegan en 18):**
  1. `src/app/app.module.ts`: añadir `provideAnimationsAsync()` no es necesario; añadir `providers: [providePrimeNG({ theme: { preset: LaraTeal, options: { darkModeSelector: '.dark-mode', cssLayer: false } }, ripple: true })]` donde `LaraTeal = definePreset(Lara, { semantic: { primary: { 50:'{teal.50}', … , 950:'{teal.950}' } } })` (import `Lara` de `@primeng/themes/lara`, `definePreset` de `@primeng/themes`, `providePrimeNG` de `primeng/config`). El selector `.dark-mode` coincide con la clase que ya se pone en `<body id="body">` (en `AppComponent.setTheme` y `NavbarComponent.darkMode`), así no hay que reescribir la lógica de toggle.
  2. `src/app/services/theme.service.ts`: `switchTheme` deja de cambiar `href` del `<link id="app-theme">` (ya no existe). Conservar la firma y `darkMode`; las claves 'lara-light'/'lara-dark' en `StorageService` se mantienen para no perder preferencias guardadas.
  3. `src/index.html`: quitar `<link id="app-theme" ... href="lara-light.css">`.
  4. `angular.json` (`build.options.styles`): quitar `node_modules/primeng/resources/primeng.min.css` y los dos bundles `theme-lara-light.css`/`theme-lara-dark.css`; añadir `src/theme-customizations.css` a `styles`. Borrar `src/theme-lara-light.css` y `src/theme-lara-dark.css`. Mantener `primeicons.css` y `primeflex.css`.
  5. `src/theme-customizations.css`: conservar `.p-component { font-family: 'Sono', sans-serif }` y la animación; añadir un bloque de **compatibilidad de variables** que defina las variables que PrimeFlex 3 y el CSS actual esperan y que el styled mode renombra a `--p-*`: `--primary-color`, `--text-color`, `--surface-ground`, `--surface-card`, `--surface-border`, `--cyan-500` y la paleta usada por `text-blue-*`, `bg-indigo-200`, `bg-cyan-500`, `text-yellow-600`, `text-red-*`, `text-orange-500`, `text-green-*`, `text-gray-700` (p. ej. `:root { --cyan-500: var(--p-cyan-500); --primary-color: var(--p-primary-color); … }`; en `.dark-mode` redefinir `--surface-ground`, `--text-color`, etc.). Usos reales encontrados: `var(--cyan-500)` en `src/theme-lara-light.css`/`-dark.css` (se mueven a customizations), `text-primary` (10), `text-blue-700` (9), `surface-ground` (2).
  6. `src/app/app.component.ts`: reemplazar `PrimeNGConfig` por `PrimeNG` de `primeng/config` si el build lo exige (en 18 aún existe `PrimeNGConfig`; `ripple` ya va en `providePrimeNG`, quitar `this.primengConfig.ripple = true`).
  7. `src/styles.scss`: revisar el override `.p-menubar { background:none!important; border:none!important }` y `.p-card-body/.p-card-content` (los nombres de clase siguen, pero comprobar visualmente).
- Breaking de componentes a revisar visualmente (claro y oscuro): `p-card` con `<p-header>` (si falla usar `<ng-template #header>`/`pTemplate="header"`), `p-carousel` (`styleClass="custom-carousel"`, `responsiveOptions`, `orientation="vertical"`), `p-menubar` (`model`), `p-timeline` (`styleClass="customized-timeline"`), `p-dialog`, `p-image` (`[preview]`), `p-scrollTop` (selector; si no compila usar `p-scrolltop`), `p-avatar`, `p-badge`, `p-skeleton`, `p-rating`, `p-button`.
- Meta de parecido: Lara + primario teal en claro y oscuro; comparar capturas del estado en el commit anterior (salto 17).

### Salto 4: Angular 19 + PrimeNG 19
- `@angular/*` ~19.2.25; cli ~19.2.27; build-angular ^19.2.27.
- TypeScript ~5.8.3 (peer `>=5.5 <5.9`); zone.js ~0.15.1; rxjs ~7.8.x.
- PrimeNG 19.1.4 (peer ng ^19, requiere `@angular/cdk ^19` y `@angular/animations`); `@primeng/themes` 19.1.4; primeicons ^7.0.0; primeflex ^3.3.1; `@angular/cdk` ^19 (peer nuevo, instalar con `npm install @angular/cdk@19`).
- `@ngx-translate/core` ^16.0.4 / `http-loader` ^16.0.1.
- Node: 20.19.3.
- Breaking: en 19 `PrimeNGConfig` pasa a `PrimeNG` (`primeng/config`); revisar `p-header`/`pTemplate`; en 19 los componentes standalone siguen aceptando `Module` (los NgModules de `primeng/*` se mantienen, no migrar a standalone). En Angular 19 los componentes/directivas son standalone por defecto: `ng update` añade `standalone: false` a los componentes del proyecto (aceptar; es migración oficial, no cambia arquitectura).

### Salto 5: Angular 20 + PrimeNG 20
- `@angular/*` ~20.3.36; cli ~20.3.43; build-angular ^20.3.43.
- TypeScript ~5.9.3 (peer `>=5.8 <6.0`); zone.js ~0.15.1; rxjs ~7.8.x.
- PrimeNG 20.4.0 (peer ng ^20.0.4, cdk ^20.0.3); `@primeng/themes` 20.4.0; `@angular/cdk` ^20; primeicons ^7.0.0; primeflex ^3.3.1.
- `@ngx-translate/core` ^16.0.4 / `http-loader` ^16.0.1.
- Node: 20.19.3 (requisito `^20.19||^22.12||>=24`, justo el mínimo).
- Breaking: `ng update` migra `browserTarget`→`buildTarget` en `angular.json`; TS ≥5.8; `provideZoneChangeDetection` explícito no es necesario. PrimeNG 20 elimina APIs deprecadas (revisar `p-header`, `p-dialog` `[(visible)]`, `p-carousel`, `p-timeline`); `tsconfig` `moduleResolution: "node"` puede dar aviso: dejar si compila.

### Salto 6: Angular 21 + PrimeNG 21 (objetivo base)
- `@angular/*` ~21.2.27; cli ~21.2.32; build-angular ^21.2.32.
- TypeScript ~5.9.3 (peer `>=5.9 <6.1`); zone.js ~0.15.1 o ~0.16.3 (ng21 permite ambos; usar ~0.16.3 si compila, igual que lo exige 22); rxjs ~7.8.2.
- PrimeNG 21.1.10 (peer ng ^21.0.7, cdk ^21); **`@primeuix/themes` ^2.0.3 reemplaza a `@primeng/themes`** (este queda en 21.0.4, dependiendo de `@primeuix/themes ^2.0.2`; cambiar imports a `@primeuix/themes/lara` y `definePreset` de `@primeuix/themes`); `@angular/cdk` ^21; primeicons ^7.0.0 (8.x ya no es MIT); primeflex ^3.3.1.
- `@ngx-translate/core` y `http-loader` ^17.0.0 o ^18.1.0 (peers `>=18`; core 18.1 exige ng ≥18). Elegir 18.1.0 (última); si cambia API (`TranslateModule.forRoot`) mantener 16.0.4, que sigue siendo válido con ng 21.
- Node: 20.19.3.
- Breaking: Angular 21 usa Vitest por defecto en proyectos nuevos, pero el proyecto conserva `@angular-devkit/build-angular:karma` con Karma+Jasmine: no migrar. `ng update` puede ofrecer migración a `@angular/build`: rechazar. Revisar `jasmine-core`/`@types/jasmine` solo si el build de tests lo exige.
- Tras el commit: **detenerse y consultar al usuario sobre el salto 22** (ver abajo).

### Salto 7 (condicional): Angular 22 + PrimeNG 22
Solo con respuesta afirmativa del usuario.
- Node: `source ~/.nvm/nvm.sh && nvm use 22.22.3`; reinstalar `node_modules` (`rm -rf node_modules` solo con aprobación; o `npm ci`).
- `@angular/*` ~22.3.2; cli ~22.3.0; build-angular ^22.3.0; TypeScript ~6.0.3 (peer `>=6.0 <6.1`; no usar 7.x); zone.js ~0.16.3; rxjs ~7.8.2.
- PrimeNG 22.1.6 (peer ng ^22.1, cdk ^22.1; dependencias `@primeicons/angular`, `@primeui/license-manager`); `@primeuix/themes` ^3.1.1; `@angular/cdk` ^22; primeicons 7.0.0 (clases `pi pi-*` siguen; el `primeicons` 8 no es MIT).
- Requisito del usuario: obtener la clave Community en primeui.dev/licenses y definir cómo se registra (según docs de PrimeNG 22); renovar anualmente. Documentar en steering/security (no commitear la clave si es secreta; verificar si es pública).
- ngx-translate 18.1.x.

## Final: auditoría, docs y steering
- [ ] F1. `npm audit` tras el último salto; guardar en `.agents/tasks/upgrade-angular-primeng/audit-after.txt`; comparar con audit-before (87). Documentar las que queden (dev-only: karma, etc.) y cuáles requieren `npm audit fix` no forzado; no usar `--force`.
- [ ] F2. Actualizar `.kiro/steering/` para reflejar versiones reales: `tech.md` (Angular/TS/Node/zone/rxjs/PrimeNG/primeicons/primeflex/ngx-translate), `primeng.md` (título "PrimeNG 15.4.1", reglas de tema Lara teal con `providePrimeNG`/`definePreset`, `darkModeSelector: '.dark-mode'`, variables `--p-*` y la capa de compatibilidad, `p-*` APIs, licencia MIT hasta 21 / PrimeUI desde 22), `angular-best-practices.md` y `structure.md`/`testing-quality.md` solo en lo que mencione versiones o archivos eliminados (`src/theme-lara-*.css`, `<link id="app-theme">`), `security.md` si cita auditoría o licencia. Commit separado `docs: update steering to new versions`.
- [ ] F3. Informe final: tabla de versiones, resultado de audit antes/después, capturas/observaciones de paridad visual, lista de decisiones (Node, licencia, salto 22).

## Digest (archivos tocados, lo leído)
- `package.json`: deps actuales Angular ^15.2.10, primeng ^15.4.1, primeicons ^6.0.1, primeflex ^3.3.1, ngx-translate core ^14 / http-loader ^7, rxjs ~7.8.1, zone.js ~0.12.0, TS ~4.9.5, build-angular ^15.2.11, cli ~15.2.11, karma ~6.4.2, jasmine-core ~4.6.0. Scripts: `ng`, `start`, `build`, `watch`, `test`. Verificar con `npx ng build` y `npx ng test --watch=false --browsers=ChromeHeadless`.
- `angular.json`: builder `@angular-devkit/build-angular:browser`, `browserTarget` en serve/extract-i18n, `styles` incluye `primeicons.css`, `primeng/resources/primeng.min.css`, `primeflex.css` y dos bundles `theme-lara-*.css` (`inject:false`). Test builder karma con `src/test.ts`, `karma.conf.js`. Cambia en saltos 1, 5 y 3.
- `tsconfig.json`: `target ES2022`, `module es2020`, `moduleResolution node`, `strictTemplates`, `useDefineForClassFields:false`. `tsconfig.app.json` incluye `src/main.ts` y `src/polyfills.ts` (`import 'zone.js'`).
- `src/main.ts`: `platformBrowserDynamic().bootstrapModule(AppModule)`; sin cambio.
- `src/app/app.module.ts`: `BrowserAnimationsModule`, `HttpClientModule`, `PagesModule`, `SharedModule`, `AppRoutingModule`, `providers: [TitleCasePipe]`. Añadir `providePrimeNG` en salto 3.
- `src/app/app.component.ts`: usa `PrimeNGConfig.ripple = true`, `TranslateService`, y alterna `body.dark-mode`; test: `src/app/app.component.spec.ts` (usa `RouterTestingModule`, declara `AppComponent`).
- `src/app/shared/navbar/navbar.component.ts`: `darkMode()` cambia `theme` entre 'lara-light'/'lara-dark' y clase `dark-mode`.
- `src/app/services/theme.service.ts`: `switchTheme(theme, darkModeStatus)` cambia `href` de `#app-theme`. Test: `theme.service.spec.ts`.
- `src/app/primeng.module.ts`: módulos Avatar, Badge, Button, Card, Carousel, Menubar, Skeleton, Timeline, Image, ScrollTop, Dialog, Rating. Sin cambios salvo que un salto elimine alguno.
- `src/app/shared/shared.module.ts`: `TranslateModule.forRoot` con `TranslateHttpLoader(http, './assets/i18n/', '.json')`. Revisar al subir ngx-translate.
- `src/index.html`: `<link id="app-theme" href="lara-light.css">` (se elimina en salto 3), kit FontAwesome, Google Fonts Sono.
- `src/theme-lara-light.css` / `-dark.css`: `@import "primeng/resources/themes/lara-{light,dark}-teal/theme.css"; @import "theme-customizations.css";` (se borran en salto 3). `src/theme-customizations.css`: `.p-component` font, `--viva-magenta: var(--cyan-500)`, animación `.gradient`.
- `src/styles.scss`: overrides `.p-menubar`, `.p-card-body`, `body.dark-mode`.
- Plantillas con PrimeNG: `p-card`+`<p-header>`, `p-carousel`, `p-dialog`, `p-image`, `p-menubar`, `p-scrollTop`, `p-timeline`, `pTemplate`.
- Línea base verificada hoy: `node -v` v20.19.3, `npm -v` 11.12.1, `npm audit` 87 vulnerabilidades. Los tests/build de línea base **no** se ejecutaron en esta investigación (no se modificó nada).
