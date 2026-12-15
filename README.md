# Portfolio

Portafolio personal de Derwing Medina (SPA). Muestra experiencia, estudios, proyectos, cursos y recomendaciones, en inglés, español y francés, con tema claro/oscuro.

## Stack
Angular 21.2 (NgModules, zone.js), PrimeNG 21.1 con tema Lara (primario teal), PrimeFlex, PrimeIcons, ngx-translate 16, RxJS 7.8, TypeScript 5.9, SCSS. Tests con Karma + Jasmine, lint con ESLint 9 y formato con Prettier 3.

## Requisitos
Node `^20.19.0 || >=22.12.0` (Netlify usa Node 22, fijado en `.nvmrc` y `netlify.toml`).

## Comandos
```bash
npm ci --legacy-peer-deps   # instalar (el lock necesita --legacy-peer-deps)
npm start                   # servidor de desarrollo
npm run build               # build de producción en dist/portfolio
npm test -- --watch=false --browsers=ChromeHeadless
npm run lint
npm run format:check        # npm run format para corregir
```

## Estructura
```
src/app/
  services/   theme, storage, language (validación de idioma), seo (título/meta por ruta)
  shared/     navbar, módulos compartidos
  pages/      home, education, projects y secciones del home
src/assets/   i18n (en, es, fr), images (WebP), og-image.jpg
src/          index.html, robots.txt, sitemap.xml, favicon.ico, apple-touch-icon.png
design-src/   imágenes originales fuera del build
```
Los textos visibles van en `src/assets/i18n/*.json` (en, es y fr siempre juntos).

## SEO
`SeoService` actualiza título, descripción, Open Graph, Twitter, canonical y `<html lang>` según ruta e idioma. El dominio de producción es `https://derwing-portfolio.netlify.app` (constante SITE_URL en `seo.config.ts`, también en index.html, robots.txt y sitemap.xml).

## Despliegue (Netlify)
`netlify.toml` define build `npm run build`, publish `dist/portfolio`, `NODE_VERSION = "22"`, `NPM_FLAGS = "--legacy-peer-deps"` y el redirect SPA `/* -> /index.html 200`. Cada PR genera un deploy preview y el merge a `main` despliega a producción.

## Asistente de IA
`/` es un chat con un asistente que responde sobre el perfil de Derwing (experiencia, proyectos, estudios, contacto, CV). `/home` es el sitio clásico (hero, experiencia, proyectos, cursos, recomendaciones); `/how-it-works` (chunk lazy, sin navbar clásico) explica la arquitectura del asistente con el diagrama (`ai-assistant-architecture.png` en español, `.en.png` en inglés y francés) y tarjetas técnicas. `/education` y `/projects` siguen igual. El chat está en un chunk lazy y no sube el presupuesto `initial`.

### Arquitectura
![Diagrama de arquitectura del asistente de IA](src/assets/images/ai-assistant-architecture.png)

[English version](src/assets/images/ai-assistant-architecture.en.png)

```
Navegador (Angular SPA, src/app/pages/chat, contrato en src/shared/chat-contract)
   │  fetch + SSE
   ▼
Netlify Functions v2 (netlify/functions)   /api/chat · /api/status · /api/feedback
   │                                        cleanup (programada, @daily)
   ├── Gemini API (@google/genai, solo en el servidor)
   └── Netlify Blobs (contadores, flag de apagado, muestras, métricas)
```
- `/api/chat` valida origen y contrato, aplica Kill_Switch, límites por IP hasheada y Global_Cap, llama a Gemini y emite la respuesta por SSE. Las URLs de las tarjetas (proyecto, CV, contacto) salen de la Link_Table (`netlify/lib/link-table.ts`), nunca del modelo.
- `/api/status` indica si el chat está activo y si se alcanzó el cap. `/api/feedback` recibe 👍/👎.
- El conocimiento del asistente vive en `src/resources/knowledge.md`. Se incluye en las funciones con `included_files` y no entra al bundle del cliente.

### Variables de entorno
Se definen en el panel de Netlify con ámbito **Functions** (las de `netlify.toml` solo existen en el build). Los valores inválidos o ausentes caen al default. No pongas valores reales en el repo.

| Variable | Descripción | Default | Secreto |
|---|---|---|---|
| `GEMINI_API_KEY` | Clave de Gemini API | ninguno (obligatoria) | Sí |
| `CHAT_IP_SALT` | Sal del HMAC con que se hashea la IP | ninguno (obligatoria) | Sí |
| `CHAT_ENABLED` | Kill_Switch por entorno: el chat solo funciona con `true` | `false` | No |
| `GEMINI_MODEL` | Modelo de Gemini | `gemini-3.5-flash-lite` | No |
| `GEMINI_MAX_OUTPUT_TOKENS` | Tokens de salida máximos | `600` | No |
| `GEMINI_THINKING_LEVEL` | Razonamiento: `MINIMAL`, `LOW`, `MEDIUM` o `HIGH` | `MINIMAL` | No |
| `GEMINI_TIMEOUT_MS` | Tiempo máximo de la llamada a Gemini (ms) | `25000` | No |
| `ALLOWED_ORIGINS` | Orígenes permitidos, separados por coma (`https` o `http://localhost`) | `https://derwing-portfolio.netlify.app` | No |
| `ALLOW_PREVIEW_ORIGINS` | Acepta `https://*--derwing-portfolio.netlify.app` (deploy previews) | `false` | No |
| `RATE_SHORT_MAX` | Peticiones por IP en la ventana corta | `15` | No |
| `RATE_SHORT_WINDOW_SECONDS` | Duración de la ventana corta (s) | `300` | No |
| `RATE_DAILY_MAX` | Peticiones por IP al día | `60` | No |
| `GLOBAL_DAILY_CAP` | Peticiones totales al día (Global_Cap); avisa en logs al 80 % | `200` | No |
| `QUESTION_SAMPLE_RATE` | Fracción de preguntas que se guardan como muestra (0 a 1) | `0.2` | No |
| `RETENTION_COUNTERS_DAYS` | Retención de contadores (días) | `2` | No |
| `RETENTION_SAMPLES_DAYS` | Retención de muestras (días) | `30` | No |
| `RETENTION_METRICS_DAYS` | Retención de métricas (días) | `90` | No |
| `RETENTION_GAPS_DAYS` | Retención de las preguntas sin respuesta en `knowledge.md` (días) | `180` | No |
| `TURNSTILE_SECRET` | Reservada para la fase 2 (Turnstile). Hoy solo se lee como booleano, no se exige token | vacío | Sí |

Genera la sal con `openssl rand -hex 32`. Cambiarla reinicia los límites por IP.

### Ejecución local
```bash
nvm use 22                  # el backend se desarrolla y prueba con Node 22
# crea .env en la raíz (ignorado por git) con:
#   GEMINI_API_KEY=<tu clave>
#   CHAT_IP_SALT=<salida de openssl rand -hex 32>
#   CHAT_ENABLED=true
#   (ALLOWED_ORIGINS no hace falta: el origen de netlify dev coincide con el de la API)
npx netlify-cli dev         # sirve Angular (4200) y las funciones en http://localhost:8888
```
La API acepta siempre las peticiones cuyo `Origin` coincide con el origen de la propia petición (el sitio llama a `/api/*` en su mismo dominio), así que funciona igual en producción, en deploy previews y en `netlify dev` sin configurar orígenes. `ALLOWED_ORIGINS` solo hace falta para permitir otros orígenes; con la variable definida se aceptan `https://` y `http://localhost` (cualquier puerto) y el valor reemplaza al default.

Deploy previews: cada preview llama a su propia API, así que no necesita configurar orígenes. `ALLOW_PREVIEW_ORIGINS=true` solo hace falta para que un preview acepte peticiones de otro preview. Para que el chat responda en un preview, define en el contexto deploy-preview (ámbito Functions) `CHAT_ENABLED=true`, `GEMINI_API_KEY` y `CHAT_IP_SALT`.

Para probar solo las funciones sin Angular: `npx netlify-cli dev --offline --dir src/assets --command 'sleep 100000' --skip-wait-port`. Los Blobs locales no son atómicos bajo concurrencia (spike S4): no sirven para validar la exactitud de los contadores.

### Comandos del asistente
```bash
npm run test:server         # Vitest del backend, con cobertura (Node 22)
npm run build && npm run check:bundle   # falla si el bundle contiene secretos, el SDK o texto de knowledge.md/System_Instruction
npm run pending:checklist   # lista los Pending_Marker de knowledge.md con línea y sección
npm run gaps:export         # descarga en un CSV las preguntas que el asistente no supo responder (--preview para previews)
npm run samples:export      # descarga en un CSV la muestra de preguntas de los visitantes (--preview, --since, --out)
```
### Preguntas sin respuesta en `knowledge.md`
Cuando el asistente no encuentra un dato en `knowledge.md`, llama a la herramienta interna `report_missing_info(topic)`. El visitante no la ve. El servidor guarda entonces un registro en la tienda `chat-gaps` de Netlify Blobs: fecha, idioma, pregunta, tema que faltaba y un extracto de la respuesta (sin IP ni cabeceras). Se guardan todas, sin muestreo, y se borran a los 180 días (`RETENTION_GAPS_DAYS`).

Para descargarlas en un solo CSV (se abre en Excel o Google Sheets):
1. Añade a tu `.env` local `NETLIFY_SITE_ID` (Project configuration → General → Project ID) y `NETLIFY_AUTH_TOKEN` (User settings → Applications → Personal access tokens). El token da acceso a tu cuenta de Netlify: no lo subas al repo.
2. Ejecuta `nvm use 22 && npm run gaps:export`. Usa `--preview` para los datos de los deploy previews, `--since AAAA-MM-DD` para filtrar por fecha y `--out archivo.csv` para elegir la ruta.
3. El CSV se guarda en `exports/` (ignorado por git). Las celdas que empiezan por `=`, `+`, `-` o `@` llevan un apóstrofo delante para que Excel o Sheets no las ejecuten como fórmulas.

### Muestra de preguntas de los visitantes
El servidor guarda una muestra aleatoria (`QUESTION_SAMPLE_RATE`, 20 % por defecto) de la última pregunta de cada petición en la tienda `chat-samples`: fecha, idioma y texto (máx. 500 caracteres), sin IP, hash ni cabeceras. Se borran a los 30 días (`RETENTION_SAMPLES_DAYS`), así que exporta y archiva el CSV antes si quieres conservar el historial. El texto no se filtra: si un visitante escribe datos personales, aparecerán en el CSV.
Se descarga igual que las preguntas sin respuesta, con las mismas variables de `.env`: `nvm use 22 && npm run samples:export` (acepta `--preview`, `--since AAAA-MM-DD` y `--out archivo.csv`). El CSV se guarda en `exports/samples-AAAA-MM-DD.csv` con la misma protección contra fórmulas.
### Mantener `knowledge.md`
- Es la única fuente del asistente. Se filtra al cargarse: se quitan el bloque de instrucciones de uso, la sección de discrepancias y las notas internas.
- Notas internas: `<!-- internal: ... -->` o líneas `> [INTERNAL] ...`. Nunca llegan al modelo.
- Pending_Markers: `[COMPLETAR]` (dato que falta), `[CONFIRMAR]` (fuentes discrepan, se anotan ambos valores) y `[DECIDIR]`. El asistente responde que no tiene ese dato. Se resuelven con `npm run pending:checklist`.
- Los ids de proyecto (`#### id: ...`, sección 3) deben coincidir con los de la Link_Table y con `chat.projects.<id>.*` en i18n. Si añades o renombras un proyecto, actualiza los tres; `link-table.spec.ts` comprueba la coincidencia con `knowledge.md`.
- Riesgo de divergencia: `knowledge.md` y `src/assets/i18n/*.json` contienen los mismos datos escritos a mano. Al cambiar experiencia, proyectos, cursos o enlaces, actualiza ambos.
- Tamaño máximo tras el filtrado: 60 000 caracteres.

### Kill_Switch
El chat está activo solo si `CHAT_ENABLED=true` **y** el flag de Blobs no vale `off`. Si Blobs falla, el chat se considera apagado. La API responde 503 `CHAT_DISABLED` y la página ofrece el enlace a `/home`.
- Inmediato (el flag se cachea hasta 30 s por instancia):
  ```bash
  npx netlify-cli blobs:set chat-flags kill-switch off   # apagar
  npx netlify-cli blobs:delete chat-flags kill-switch    # volver a depender solo de CHAT_ENABLED
  ```
  Requiere la CLI enlazada al sitio (`netlify link`). En deploy previews y branch deploys las tiendas llevan el prefijo del contexto (p. ej. `deploy-preview-chat-flags`).
- Con redeploy: `CHAT_ENABLED=false` en el panel de Netlify.

### Retención y privacidad
- Muestras de preguntas (`QUESTION_SAMPLE_RATE`): anónimas, sin IP ni cabeceras, texto de hasta 500 caracteres. Los logs no incluyen texto de mensajes, IP ni hash.
- La IP solo se usa como HMAC con `CHAT_IP_SALT` para los límites.
- `cleanup` se ejecuta a diario y borra contadores (2 días), muestras (30) y métricas (90) por la fecha de la clave. Solo corre en producción: las Scheduled Functions no se ejecutan en previews, y la función ignora cualquier contexto distinto de `production`.
- La página muestra un aviso de privacidad. Con el nivel gratuito de la Gemini API, Google puede usar los mensajes para mejorar sus productos y revisarlos de forma humana. Los visitantes no deben escribir datos personales.

### Antes de publicar
No se hace merge a `main` hasta cerrar la Pending_Checklist: cada `[COMPLETAR]`, `[CONFIRMAR]` y `[DECIDIR]` de `knowledge.md` debe resolverse o aceptarse de forma explícita por el dueño (`npm run pending:checklist`). Antes del merge también: `npm run lint`, `npm run format:check`, `npm test`, `npm run test:server`, `npm run build` y `npm run check:bundle`.
