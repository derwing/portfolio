---
inclusion: always
---
# Estructura y convenciones

```
src/app/
  app.module.ts / app-routing.module.ts / app.component.*   # raíz NgModule
  primeng.module.ts        # re-exporta módulos PrimeNG usados
  services/                # theme.service, storage.service (+ .spec.ts)
  shared/                  # SharedModule: Navbar, PrimengModule, TranslateModule (loader http)
  pages/
    pages.module.ts        # declara TODOS los componentes de página
    pages.route.ts
    <feature>/<feature>.component.{ts,html,scss,spec.ts}
    <feature>/<feature>.route.ts   # exporta const X_ROUTE: Route
src/assets/{i18n,images,icons,products}
src/testing/               # testing-providers.ts: helper compartido de los specs
eslint.config.js .prettierrc .prettierignore   # lint y formato
src/environments/
```

## Estado actual a respetar
- Arquitectura **NgModules** (no standalone) y rutas eager en `AppRoutingModule` (`HOME_ROUTE`, `EDUCATION_ROUTE`, `PROJECTS_ROUTE`).
- Hay componentes que son secciones del home (`work-areas`, `latest-projects`, `latest-courses`, `recomendations`, `work-experience`) ubicados en `pages/` junto a páginas reales.

## Convenciones
- Archivos en kebab-case: `latest-projects.component.ts`; clases en PascalCase; selector con prefijo `app-`.
- Un componente = `.ts`, `.html`, `.scss`, `.spec.ts` (generar con `ng g c`, que ya usa scss).
- Rutas: un archivo `*.route.ts` por feature exportando una constante `Route`.
- Código nuevo: escribir componentes nuevos como **standalone** (valor por defecto en Angular 19+) y declararlos en `imports` donde se usen; no añadirlos a `declarations` de `PagesModule`. Los componentes existentes llevan `standalone: false`; su migración solo si el dueño la pide (ver `angular-best-practices.md`).
- Imágenes en `src/assets/images/` con nombres kebab-case en minúsculas (hoy hay mezcla: `AidPassWeb.png`, `aidpass_alert_Watch.png`). No commitear fuentes de diseño (`hero-background.xcf`) ni archivos `*OLD*`.
- Usar rutas `/assets/...` absolutas o `[src]` con `NgOptimizedImage`, no `../../../assets`.
- Sin `console.log` ni código comentado en commits.
