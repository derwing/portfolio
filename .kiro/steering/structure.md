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
src/app/pages/how-it-works/ # /how-it-works (standalone lazy, HOW_IT_WORKS_ROUTE): diagrama por idioma y tarjetas técnicas
src/app/pages/chat/        # asistente de IA (standalone, OnPush, signals); ruta `/`
  chat.route.ts            # CHAT_ROUTE, loadComponent lazy
  chat-page/               # ChatPageComponent
  components/              # app-shell (tokens --app-*, fuentes Outfit/Geist), site-header, how-it-works-card, copy-button, chat-input, message-list, message-bubble, markdown-view, suggestion-chips, feedback-buttons, error-banner, privacy-notice, typewriter-text, tarjetas (contact, project, cv-download)
  services/                # chat.service, chat-api.client, chat-availability.service
  utils/                   # markdown-parser (AST propio), link-sanitizer, request-builder, error-mapper
  models/                  # chat-view.models.ts
src/shared/chat-contract/  # tipos, validación y SSE compartidos entre frontend y backend (specs en Karma)
src/resources/knowledge.md # fuente única de conocimiento del asistente (público, se empaqueta en la función)
src/assets/{i18n,images,icons,products}
src/testing/               # testing-providers.ts y chat-fetch.ts: helpers compartidos de los specs
netlify/functions/         # chat.mts, feedback.mts, status.mts, cleanup.mts (finas; delegan en lib/)
netlify/lib/               # lógica del backend + specs Vitest (*.spec.ts) y testing/fake-blob-store.ts
netlify/evaluation/        # Evaluation_Suite manual (eval-questions.md, run-eval.mts)
scripts/                   # check-bundle-secrets.mjs, pending-checklist.mjs
vitest.config.ts netlify.toml .nvmrc
eslint.config.js .prettierrc .prettierignore   # lint y formato
src/environments/
```

## Estado actual a respetar
- Arquitectura **NgModules** (no standalone) para lo previo y rutas en `AppRoutingModule`: `CHAT_ROUTE` (`/`, `loadComponent` lazy, el chat es la portada), `HOME_ROUTE` (`/home`, el sitio clásico), `EDUCATION_ROUTE`, `PROJECTS_ROUTE`.
- `netlify/` y `src/shared/chat-contract/` no importan código de `src/app`. El contrato compartido es la única frontera entre frontend y backend.
- Hay componentes que son secciones del home (`work-areas`, `latest-projects`, `latest-courses`, `recomendations`, `work-experience`) ubicados en `pages/` junto a páginas reales.

## Convenciones
- Archivos en kebab-case: `latest-projects.component.ts`; clases en PascalCase; selector con prefijo `app-`.
- Un componente = `.ts`, `.html`, `.scss`, `.spec.ts` (generar con `ng g c`, que ya usa scss).
- Rutas: un archivo `*.route.ts` por feature exportando una constante `Route`.
- Textos del chat bajo la clave `chat.*` en `src/assets/i18n/{en,es,fr}.json`.
- Código nuevo: escribir componentes nuevos como **standalone** (valor por defecto en Angular 19+) y declararlos en `imports` donde se usen; no añadirlos a `declarations` de `PagesModule`. Los componentes existentes llevan `standalone: false`; su migración solo si el dueño la pide (ver `angular-best-practices.md`).
- Imágenes en `src/assets/images/` con nombres kebab-case en minúsculas (hoy hay mezcla: `AidPassWeb.png`, `aidpass_alert_Watch.png`). No commitear fuentes de diseño (`hero-background.xcf`) ni archivos `*OLD*`.
- Usar rutas `/assets/...` absolutas o `[src]` con `NgOptimizedImage`, no `../../../assets`.
- Sin `console.log` ni código comentado en commits.
