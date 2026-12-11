# Implementation Plan: Asistente de IA del portafolio

## Overview

Plan de implementación en TypeScript (Angular 21 standalone para el chat, Netlify Functions v2 en `.mts` para el backend). Las dependencias del feature (`@google/genai`, `@netlify/blobs`, `@netlify/functions`, `fast-check`, `vitest`) ya están instaladas, por lo que no hay tarea de instalación. Rama de trabajo: `chore/upgrade-angular-primeng`. El backend se desarrolla y prueba con Node 22 (`nvm use 22`).

Orden: spikes de verificación, contrato compartido, tooling de pruebas, `knowledge.md` y Knowledge_Loader, Link_Table, backend, frontend, rutas y SEO, despliegue y scripts, Evaluation_Suite, documentación y checklist final. Cada fase termina con un checkpoint (`npm run lint`, `npm run format:check`, pruebas y build).

Las tareas de prueba del contrato, el validador, el rate limiter, la Link_Table, el parser de streaming y el Knowledge_Loader son obligatorias (Req 20.8). El resto de las pruebas son opcionales (`*`).

Las decisiones y acciones del dueño no son tareas de código: están en la sección "Tareas del dueño" al final y no forman parte del grafo de dependencias.

## Tasks

- [x] 1. Spikes de verificación (cortos, con criterio de salida)
  - Cada spike crea código desechable mínimo en `netlify/functions/spike-*.mts` (o en la ruta indicada) y registra la conclusión en `.kiro/specs/portfolio-ai-assistant/spikes/<spike>.md` con: resultado (ok / ajuste necesario), comando usado y decisión que se traslada al diseño. Se ejecutan con `nvm use 22`. Al terminar cada spike se borra el código desechable y solo queda el documento de conclusiones.
  - [x] 1.1 Spike S1: streaming real por `/api/chat`
    - Crear una función v2 de prueba que emita 5 eventos SSE con una pausa de 500 ms entre cada uno, con `config.path = '/api/spike-stream'`.
    - Criterio de salida: con `npx netlify-cli dev`, `curl -N` recibe los eventos de forma escalonada (sin buffering) y se documentan las cabeceras efectivas y el tiempo máximo de la función. La comprobación en un deploy preview la hace el dueño (ver tareas del dueño).
    - Escribir `.kiro/specs/portfolio-ai-assistant/spikes/s1-streaming.md`.
    - _Requirements: 4.1, 4.7, 4.8, 8.9_
  - [x] 1.2 Spike S2: Gemini con function calling en streaming
    - Escribir un script `netlify/spikes/gemini-spike.mts` que use `@google/genai` con `generateContentStream`, una `functionDeclaration` (`show_cv`) y la clave de un `.env` local ignorado por git.
    - Criterio de salida: se documenta si `chunk.text` y `chunk.functionCalls` funcionan en streaming, el nombre válido del parámetro de razonamiento para `GEMINI_THINKING_LEVEL`, y que con `maxOutputTokens = 600` la respuesta no queda vacía en español. Si `generateContentStream` no sirve, se documenta el uso de la Interactions API y el cambio queda limitado a `gemini-client.ts`.
    - Escribir `.kiro/specs/portfolio-ai-assistant/spikes/s2-gemini.md`.
    - _Requirements: 8.1, 8.3, 8.4, 8.7, 8.12, 10.1_
  - [x] 1.3 Spike S3: `included_files` entrega `knowledge.md`
    - Añadir temporalmente `[functions] included_files = ["src/resources/knowledge.md"]` a `netlify.toml` y una función `spike-knowledge.mts` que lea el archivo con `path.resolve(process.env['LAMBDA_TASK_ROOT'] ?? process.cwd(), 'src/resources/knowledge.md')` y responda su longitud.
    - Criterio de salida: la ruta resuelve en `netlify dev` y se documenta la ruta esperada en el paquete desplegado. Se revierte el cambio temporal de `netlify.toml` salvo el bloque `included_files`, que se conserva.
    - Escribir `.kiro/specs/portfolio-ai-assistant/spikes/s3-included-files.md`.
    - _Requirements: 19.16, 19.17_
  - [x] 1.4 Spike S4: Netlify Blobs con consistencia fuerte y `onlyIfMatch`
    - Escribir una función `spike-blobs.mts` que haga `getWithMetadata` con `consistency: 'strong'`, `set` con `onlyIfNew` y `set` con `onlyIfMatch`, y lance 10 incrementos concurrentes.
    - Criterio de salida: el contador final es igual al número de éxitos reportados en `netlify dev`. Se documenta el comportamiento de `modified` y de los reintentos. Si falla, se documenta el plan B del diseño (clave única por petición y conteo por `list`).
    - Escribir `.kiro/specs/portfolio-ai-assistant/spikes/s4-blobs.md`.
    - _Requirements: 7.8, 7.12_

- [x] 2. Checkpoint - Revisar conclusiones de los spikes
  - Confirmar que los cuatro documentos de spike existen, que no queda código desechable y que `npm run lint` y `npm run format:check` pasan. Ensure all tests pass, ask the user if questions arise.

- [x] 3. Contrato compartido cliente/servidor
  - [x] 3.1 Crear los tipos del contrato
    - Crear `src/shared/chat-contract/types.ts` con `CHAT_LIMITS`, `ChatRole`, `ChatLang`, `ChatMessageDto`, `ChatRequest`, `StreamErrorCode` (incluido `BLOCKED`), `PreStreamErrorCode`, `PreStreamStatus`, `PreStreamError`, `ActionName`, argumentos de acción, `StreamEvent`, `FeedbackVote`, `FeedbackRequest`, `ChatStatus` y `ValidationResult`.
    - Sin dependencias de Node ni del DOM.
    - _Requirements: 4.8, 4.9, 4.10, 4.14, 6.10, 6.11, 7.17_
  - [x] 3.2 Implementar `validateChatRequest` y `validateFeedback`
    - Crear `src/shared/chat-contract/validate.ts`: 1 a 12 mensajes, `role` `user`/`model`, `text` no vacío de hasta 500 caracteres, último mensaje `user`, `lang` `es`/`en`, rechazo de campos desconocidos (incluido `content`) y código estable `INVALID`.
    - `validateFeedback` acepta solo `{ vote: 'up' | 'down' }`.
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.13, 11.3_
  - [x] 3.3 Implementar `encodeEvent` y `SseParser`
    - Crear `src/shared/chat-contract/sse.ts`: `encodeEvent(event): string` y `SseParser.push(chunk)` que tolera fragmentos arbitrarios, `\r\n`, comentarios `:`, y descarta eventos desconocidos o con JSON inválido.
    - _Requirements: 4.8, 4.9, 4.14_
  - [x] 3.4 Exponer el contrato y configurar la importación desde `netlify/`
    - Crear `src/shared/chat-contract/index.ts` que reexporta tipos, validadores y SSE.
    - Verificar que `tsconfig` del frontend y el `tsconfig` de `netlify/` (creado en la tarea 4.1) resuelven la misma ruta de importación, sin copiar código.
    - _Requirements: 6.11_
  - [x] 3.5 Escribir pruebas del validador `validateChatRequest`
    - Archivo `src/shared/chat-contract/validate-chat-request.spec.ts` (Karma + Jasmine + fast-check, `numRuns` >= 100).
    - Ejemplos: 5 000 caracteres, `content` en lugar de `text`, 13 mensajes, último mensaje `model`, `lang` inválido.
    - **Property 2: El validador acepta exactamente los requests conformes**
    - **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6, 6.13**
  - [x] 3.6 Escribir prueba de ida y vuelta del Chat_Request
    - Archivo `src/shared/chat-contract/validate-roundtrip.spec.ts`.
    - **Property 1: Ida y vuelta del Chat_Request**
    - **Validates: Requirements 6.12**
  - [x] 3.7 Escribir pruebas de `validateFeedback`
    - Archivo `src/shared/chat-contract/validate-feedback.spec.ts`.
    - **Property 19: Validación de feedback**
    - **Validates: Requirements 11.3**
  - [x] 3.8 Escribir pruebas del parser SSE
    - Archivo `src/shared/chat-contract/sse.spec.ts`: fragmentación arbitraria, `\r\n`, comentarios, JSON inválido descartado, eventos desconocidos, y prueba de contrato (`encodeEvent` del servidor leído por `SseParser` del cliente).
    - **Property 5: Ida y vuelta de SSE con fragmentación arbitraria**
    - **Validates: Requirements 4.8, 4.9, 4.14**

- [x] 4. Tooling de pruebas del backend
  - [x] 4.1 Configurar Vitest, `tsconfig` de `netlify/` y el script `test:server`
    - Crear `vitest.config.ts` (entorno node, cobertura v8, incluye `netlify/**/*.spec.ts`) y `netlify/tsconfig.json` estricto.
    - Añadir a `package.json` el script `"test:server": "vitest run --coverage"`. No instalar dependencias.
    - Excluir `netlify/` de la compilación de Angular y de Karma si hiciera falta, y verificar que `eslint.config.js` lint cubre `netlify/**/*.ts,mts`.
    - _Requirements: 20.7, 20.8, 20.10, 21.9_

- [x] 5. Base de conocimiento y Knowledge_Loader
  - [x] 5.1 Convertir las notas internas y limpiar `knowledge.md`
    - En `src/resources/knowledge.md`: convertir las notas internas actuales (por ejemplo "Candidato natural…") a `<!-- internal: ... -->` o `> [INTERNAL] ...`.
    - Reescribir la sección 11 ("Zona prohibida (NO incluir en este archivo)") para que el modelo no la lea como una orden ambigua, retirar referencias obsoletas (versión de Angular) y conservar los ids de proyecto de la sección 3.
    - _Requirements: 19.7, 19.21, 19.22, 19.23_
  - [x] 5.2 Completar `knowledge.md` con el contenido del sitio
    - Incorporar experiencia, proyectos, cursos, certificaciones, recomendaciones (resumen general sin nombres) y enlaces de `src/assets/i18n/{en,es,fr}.json` y de los componentes de página.
    - Ubicación "Bogotá, Colombia (remoto)", sin proyectos de práctica, sin teléfono ni WhatsApp. Marcar vacíos con `[COMPLETAR]` y discrepancias con ambos valores y `[CONFIRMAR]`. Registrar Forbidden_Zone y discrepancias como pendientes del dueño.
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.8, 19.9, 19.12, 21.4, 21.5_
  - [x] 5.3 Implementar el Knowledge_Loader
    - Crear `netlify/lib/knowledge-loader.ts` con `filterKnowledge(raw)` (puro, idempotente: quita bloque de instrucciones de uso, sección de discrepancias y notas internas; conserva Pending_Marker y Forbidden_Zone) y `loadKnowledge()` (lee con la ruta validada en S3, filtra y cachea en memoria). Constantes `KNOWLEDGE_MAX_CHARS = 60000` y `CONTEXT_BUDGET_CHARS = 90000`.
    - _Requirements: 9.3, 19.13, 19.15, 19.16_
  - [x] 5.4 Escribir pruebas unitarias del Knowledge_Loader sobre el archivo real
    - Archivo `netlify/lib/knowledge-loader.spec.ts`: el resultado no contiene instrucciones de uso, discrepancias ni notas internas; tamaño por debajo de `KNOWLEDGE_MAX_CHARS`; instrucción + conocimiento + 12 mensajes de 500 caracteres por debajo de `CONTEXT_BUDGET_CHARS`.
    - _Requirements: 19.14, 19.15, 20.8_
  - [x] 5.5 Escribir prueba de propiedades del filtrado
    - Archivo `netlify/lib/knowledge-filter.spec.ts` con fast-check.
    - **Property 18: Filtrado del conocimiento**
    - **Validates: Requirements 19.13, 19.14, 19.5**
  - [x] 5.6 Implementar utilidades de la Pending_Checklist
    - Crear `netlify/lib/knowledge-tools.ts` con `extractProjectIds(raw)` y `listPendingMarkers(raw)` (marca, línea y sección), y un script `scripts/pending-checklist.mjs` ejecutable con Node que imprime la Pending_Checklist.
    - _Requirements: 19.10, 19.18_

- [x] 6. Link_Table y enlace de Google Play
  - [x] 6.1 Implementar la Link_Table y `resolveToolCall`
    - Crear `netlify/lib/link-table.ts` con los 10 ids de proyecto, contacto (correo `mailto:`, LinkedIn, GitHub), `cv: null` y `resolveToolCall(name, args)`, que ignora cualquier URL de los argumentos, devuelve `null` para funciones no declaradas, ids ausentes o `show_cv` sin URL.
    - URLs de Google Play sin la coma `apps/,details`.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.13, 10.15, 10.16, 10.17, 10.18, 21.3_
  - [x] 6.2 Corregir el enlace de Google Play en `latest-projects.component.ts`
    - Quitar la coma sobrante `apps/,details` en `src/app/pages/latest-projects/latest-projects.component.ts` (y en cualquier otro componente, plantilla o JSON donde aparezca, verificado con grep).
    - _Requirements: 10.16_
  - [x] 6.3 Escribir pruebas unitarias de la Link_Table
    - Archivo `netlify/lib/link-table.spec.ts`: todas las URLs son `https:` o `mailto:` y válidas, sin la coma de Google Play, `aidpass-alert` y `aidpass-alert-watch` comparten URL como excepción documentada, sin proyectos de Frontend Mentor, y los ids coinciden con los de `knowledge.md` usando `extractProjectIds`.
    - _Requirements: 10.3, 10.16, 10.17, 10.18, 19.18, 20.8_
  - [x] 6.4 Escribir prueba de propiedades de `resolveToolCall`
    - Archivo `netlify/lib/link-table-resolve.spec.ts` con fast-check.
    - **Property 8: Las tool calls se resuelven solo desde la Link_Table**
    - **Validates: Requirements 10.2, 10.4, 10.5, 10.6, 10.13**

- [x] 7. Checkpoint - Contrato, conocimiento y Link_Table
  - Ejecutar `npm run lint`, `npm run format:check`, `npx ng test --watch=false --browsers=ChromeHeadless` y `npm run test:server` (con `nvm use 22`). Ensure all tests pass, ask the user if questions arise.

- [x] 8. Backend: configuración, protecciones y límites
  - [x] 8.1 Implementar la lectura de configuración
    - Crear `netlify/lib/config.ts` que lee las variables de entorno del diseño con sus valores por defecto (modelo, tokens, razonamiento, límites, cap, retenciones, muestreo, orígenes) y expone `isChatEnabledByEnv`.
    - _Requirements: 7.7, 7.9, 7.10, 8.2, 8.3, 8.4, 8.12, 12.4_
  - [x] 8.2 Implementar respuestas HTTP y validación de origen
    - Crear `netlify/lib/http.ts` (`json()`, errores previos al stream con el conjunto cerrado `PreStreamErrorCode`, cabeceras `no-store` y `nosniff`) y `netlify/lib/origin.ts` (`isOriginAllowed` con lista exacta, patrón de previews opcional y `Sec-Fetch-Site`).
    - _Requirements: 6.10, 7.1, 7.2, 7.13, 7.17, 7.18_
  - [x] 8.3 Implementar el hash de IP
    - Crear `netlify/lib/ip-hash.ts` con `hashIp(ip, salt)` (HMAC-SHA-256, 32 caracteres hex).
    - _Requirements: 7.3, 12.3_
  - [x] 8.4 Implementar la decisión pura de límites
    - Crear `netlify/lib/rate-limit.ts` con `LimitConfig`, `LimitState`, `LimitDecision` y `evaluateLimits(state, cfg, nowMs)` con `retryAfterSeconds` y ventanas fijas.
    - _Requirements: 7.4, 7.5, 7.9_
  - [x] 8.5 Implementar contadores sobre Netlify Blobs con CAS por ETag
    - Crear `netlify/lib/blob-counter.ts` con la interfaz `CounterStore`, la implementación con `@netlify/blobs` (`consistency: 'strong'`, `onlyIfNew`, `onlyIfMatch`, hasta 4 reintentos con espera aleatoria de 10 a 60 ms, falla cerrada) y el prefijo de tienda por contexto de deploy. Incluir `FakeBlobStore` en `netlify/lib/testing/fake-blob-store.ts`.
    - _Requirements: 7.8, 7.12_
  - [x] 8.6 Implementar el guard de la petición
    - Crear `netlify/lib/guard.ts` que orquesta Kill_Switch (`CHAT_ENABLED` más flag `chat-flags/kill-switch` con caché de 30 s), límites corto y diario, Global_Cap diario y `shouldWarnCap`. Si Blobs falla, falla cerrada con `UNAVAILABLE`.
    - _Requirements: 7.6, 7.7, 7.8, 7.12, 7.15, 18.4, 18.5_
  - [x] 8.7 Escribir pruebas del Rate_Limiter
    - Archivo `netlify/lib/rate-limit.spec.ts`: cambio de ventana, `Retry-After`, IP `unknown`, rechazo corto y diario.
    - **Property 11: Límites por IP**
    - **Validates: Requirements 7.4, 7.5, 7.9**
  - [x] 8.8 Escribir pruebas de los contadores CAS
    - Archivo `netlify/lib/blob-counter.spec.ts` con `FakeBlobStore`: reintentos, agotamiento (503) y concurrencia.
    - **Property 13: Contadores CAS bajo concurrencia**
    - **Validates: Requirements 7.8, 7.12**
  - [ ]* 8.9 Escribir pruebas de la lista de orígenes
    - Archivo `netlify/lib/origin.spec.ts`.
    - **Property 9: Lista de orígenes**
    - **Validates: Requirements 7.1, 7.2**
  - [ ]* 8.10 Escribir pruebas del hash de IP
    - Archivo `netlify/lib/ip-hash.spec.ts`.
    - **Property 10: Hash de IP**
    - **Validates: Requirements 7.3, 12.3**
  - [ ]* 8.11 Escribir pruebas del Global_Cap y el aviso al 80 %
    - Archivo `netlify/lib/guard.spec.ts`, incluido el kill switch por flag.
    - **Property 12: Global_Cap y aviso al 80 %**
    - **Validates: Requirements 7.6, 18.4, 18.5**

- [x] 9. Backend: System_Instruction y cliente Gemini
  - [x] 9.1 Implementar la System_Instruction
    - Crear `netlify/lib/system-instruction.ts` con `buildSystemInstruction(lang, knowledge)` con las 13 reglas del diseño; `lang` solo acepta `es` o `en`.
    - _Requirements: 9.1, 9.2, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13, 9.14, 9.15, 9.16_
  - [x] 9.2 Definir `GeminiPort` y el mapeo de errores
    - Crear `netlify/lib/gemini-port.ts` (`GeminiInput`, `GeminiChunk`) y `netlify/lib/upstream-errors.ts` (`mapUpstreamError` devuelve `UPSTREAM` o `BLOCKED` y nunca el mensaje original).
    - _Requirements: 8.10, 8.11_
  - [x] 9.3 Implementar el cliente Gemini
    - Crear `netlify/lib/gemini-client.ts` con `@google/genai` según la conclusión del spike S2: `generateContentStream`, `functionDeclarations` (`show_cv`, `show_project` con enum de ids, `show_contact`), `maxOutputTokens`, razonamiento mínimo, `AbortSignal.timeout(25000)` y detección de bloqueo por seguridad.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.10, 8.11, 8.12, 10.1_
  - [ ]* 9.4 Crear `FakeGemini` y probar el mapeo de errores
    - Crear `netlify/lib/testing/fake-gemini.ts` (secuencias de texto, tool, bloqueo, error y timeout) y `netlify/lib/upstream-errors.spec.ts`.
    - **Property 14: Los errores de Gemini no se filtran y el bloqueo es BLOCKED**
    - **Validates: Requirements 8.10, 8.11**
  - [ ]* 9.5 Escribir pruebas de la System_Instruction
    - Archivo `netlify/lib/system-instruction.spec.ts`: contiene las 13 reglas, no contiene marcadores del bloque de uso ni de discrepancias y rechaza un `lang` distinto de `es`/`en`.
    - _Requirements: 9.1, 9.2, 9.13, 9.14_

- [x] 10. Backend: funciones, muestra, métricas y limpieza
  - [x] 10.1 Implementar muestras, retención y logs
    - Crear `netlify/lib/samples.ts` (`shouldSample`, `buildQuestionSample` sin IP ni cabeceras, texto de 500 como máximo, clave `samples/{yyyymmdd}/{uuid}`), `netlify/lib/retention.ts` (`selectExpired` por la fecha o ventana de la clave) y `netlify/lib/logging.ts` (`buildLogEvent` sin texto, IP, hash ni API key; métricas diarias mejor esfuerzo).
    - _Requirements: 12.2, 12.4, 12.5, 12.6, 12.7, 12.8, 18.1, 18.2, 18.3_
  - [x] 10.2 Implementar `chat.mts` con el pipeline SSE
    - Crear `netlify/functions/chat.mts` (`config.path = '/api/chat'`): método, origen, `Content-Type`, tope de 16 384 bytes, `validateChatRequest`, guard, system instruction con `loadKnowledge`, `GeminiPort`, `resolveToolCall`, `ReadableStream` SSE con cabeceras `text/event-stream`, `no-store, no-transform`, un único evento terminal (`done` con `remaining` o `error`), muestra anónima, métricas y logs.
    - _Requirements: 4.1, 4.7, 4.8, 4.9, 4.10, 4.11, 6.1, 6.7, 6.8, 6.9, 7.1, 7.2, 7.4, 7.5, 7.6, 7.7, 7.12, 7.13, 8.10, 8.11, 9.3, 10.2, 12.2, 18.1, 18.3_
  - [x] 10.3 Implementar `status.mts`
    - Crear `netlify/functions/status.mts` (`/api/status`, GET) que devuelve `{ enabled, capReached }` sin incrementar el cap, con contador propio de 60 por 5 min por IP hasheada.
    - _Requirements: 7.16, 13.7_
  - [x] 10.4 Implementar `feedback.mts`
    - Crear `netlify/functions/feedback.mts` (`/api/feedback`, POST): validación con `validateFeedback`, mismo Rate_Limiter y suma a las métricas diarias.
    - _Requirements: 7.16, 11.2, 11.3_
  - [x] 10.5 Implementar `cleanup.mts`
    - Crear `netlify/functions/cleanup.mts` con `config.schedule = '@daily'` que lista por prefijo y borra con `selectExpired` (contadores 2 días, muestras 30, métricas 90). Solo en producción.
    - _Requirements: 7.14, 7.19, 12.6, 12.10_
  - [ ]* 10.6 Escribir pruebas del flujo de eventos del pipeline
    - Archivo `netlify/functions/chat.spec.ts` con `FakeGemini` y `FakeBlobStore`.
    - **Property 6: Un único evento terminal**
    - **Validates: Requirements 4.11**
  - [ ]* 10.7 Escribir pruebas de la muestra anónima
    - Archivo `netlify/lib/samples.spec.ts`.
    - **Property 15: Question_Sample anónima y acotada**
    - **Validates: Requirements 12.2, 12.4, 12.5**
  - [ ]* 10.8 Escribir pruebas de retención
    - Archivo `netlify/lib/retention.spec.ts`.
    - **Property 16: Selección de entradas vencidas**
    - **Validates: Requirements 12.6**
  - [ ]* 10.9 Escribir pruebas de logs
    - Archivo `netlify/lib/logging.spec.ts`.
    - **Property 17: Los logs no contienen datos sensibles**
    - **Validates: Requirements 12.7, 12.8, 18.1, 18.2**
  - [ ]* 10.10 Escribir pruebas de integración de los errores previos al stream
    - Archivo `netlify/functions/chat-errors.spec.ts`: 400, 403, 405, 413, 429 con `Retry-After`, 503 (`CHAT_DISABLED`, `CAP_REACHED`, `UNAVAILABLE`), y que Gemini no se llama en esos casos. Pruebas de `status.mts` y `feedback.mts`.
    - _Requirements: 6.7, 6.8, 6.9, 7.2, 7.4, 7.5, 7.6, 7.7, 7.12, 7.13, 11.3_

- [x] 11. Checkpoint - Backend completo
  - Con `nvm use 22`: `npm run lint`, `npm run format:check`, `npm run test:server` y `npm run build`. Ensure all tests pass, ask the user if questions arise.

- [x] 12. Frontend: lógica del chat
  - [x] 12.1 Crear modelos y utilidades puras
    - Crear en `src/app/pages/chat/`: `models/chat-view.models.ts`, `utils/link-sanitizer.ts` (`sanitizeLinkHref`: solo `https:`/`mailto:`), `utils/markdown-parser.ts` (texto a AST de párrafos, énfasis, listas y enlaces, tolerante a Markdown incompleto, sin HTML), `utils/request-builder.ts` (`buildRequestMessages`, `canSend`) y `utils/error-mapper.ts` (status/código a clave i18n).
    - _Requirements: 3.4, 3.5, 4.3, 4.5, 5.2, 5.3, 5.6, 13.1, 13.2, 13.3, 13.11_
  - [x] 12.2 Implementar `ChatApiClient` y `ChatAvailabilityService`
    - Crear `services/chat-api.client.ts` (`fetch` mediante el token de inyección `CHAT_FETCH`, `ReadableStream`, `TextDecoder` en modo `stream`, `SseParser`, `AbortController`; `status()` y `feedback()`) y `services/chat-availability.service.ts` (GET `/api/status`; si falla, el chat sigue habilitado).
    - _Requirements: 4.2, 13.7, 13.8, 11.2_
  - [x] 12.3 Implementar `ChatService` con signals
    - Crear `services/chat.service.ts` (`providedIn: 'root'`): `messages`, `phase`, `error`, `remaining`, `hasStarted`, `send`, `stop` (conserva el texto parcial), `regenerate`, `reset`, `vote`; función pura `applyEvent(state, event)`. Idioma `lang` con `resolveLanguage`. Sin `localStorage` ni `sessionStorage`.
    - _Requirements: 3.6, 3.7, 3.8, 3.9, 3.10, 4.2, 4.12, 4.13, 5.1, 5.4, 5.5, 5.7, 11.2, 11.4, 11.6, 12.9, 13.4, 13.5, 13.11_
  - [ ]* 12.4 Escribir pruebas del parser de Markdown y de enlaces
    - Archivos `utils/markdown-parser.spec.ts` y `utils/link-sanitizer.spec.ts`.
    - **Property 7: Los enlaces del Markdown son seguros**
    - **Validates: Requirements 4.3, 4.5**
  - [ ]* 12.5 Escribir pruebas del historial y la compuerta de envío
    - Archivos `utils/request-builder.spec.ts`.
    - **Property 3: Ventana del historial enviado**
    - **Property 4: Compuerta de envío**
    - **Validates: Requirements 5.2, 5.3, 5.6, 3.4, 3.5**
  - [x] 12.6 Escribir pruebas del cliente de streaming y del `ChatService`
    - Archivos `services/chat-api.client.spec.ts` y `services/chat.service.spec.ts` con `fetch` simulado por `CHAT_FETCH`: fragmentación de chunks, texto parcial al cortarse, `stop` conserva el texto, `regenerate` reemplaza la última respuesta, `reset` vacía, errores 403/429/503 y de red, evento `error` con cada código, evento `action` desconocido ignorado.
    - _Requirements: 3.7, 3.8, 4.2, 5.4, 5.5, 10.14, 13.1, 13.2, 13.3, 13.4, 13.5, 13.11, 20.8, 20.9_

- [x] 13. Frontend: componentes, i18n y accesibilidad
  - [x] 13.1 Crear `TypewriterText` y `SuggestionChips`
    - Componentes standalone `OnPush` en `components/typewriter-text/` y `components/suggestion-chips/`. Typewriter con capa invisible que reserva la altura (CLS 0), texto completo en `sr-only`, `aria-hidden` en la capa animada, `prefers-reduced-motion` por `DOCUMENT.defaultView`, temporizador limpiado con `DestroyRef`. Cuatro chips desde i18n.
    - _Requirements: 2.1, 2.4, 2.5, 2.6, 2.7, 2.8, 2.10, 14.9, 17.7_
  - [x] 13.2 Crear `MarkdownView`, `MessageBubble` y `MessageList`
    - Componentes en `components/markdown-view/`, `message-bubble/` y `message-list/`: pintan el AST con `@switch` sin `innerHTML` ni `bypassSecurityTrust*`, enlaces con `target="_blank"` y `rel="noopener noreferrer"`, región `role="log"` con `aria-live="off"` durante el streaming y un nodo `aria-live="polite"` que anuncia la respuesta completa una vez, scroll al último mensaje, regenerar.
    - _Requirements: 3.8, 3.9, 4.3, 4.4, 4.5, 4.6, 14.4, 14.5, 14.10_
  - [x] 13.3 Crear `ChatInput`, `FeedbackButtons`, `PrivacyNotice` y `ErrorBanner`
    - `ChatInput`: `textarea` con etiqueta, contador, Enter y Shift+Enter, botón enviar o detener, foco conservado tras enviar, `aria-label` en botones de icono. `FeedbackButtons`: 👍/👎 con `aria-label`, deshabilitados tras votar, habilitados si el envío falla. `PrivacyNotice`: aviso con muestra anónima, envío a Google, uso para mejorar productos, revisores humanos y no escribir datos personales. `ErrorBanner`: mensaje por tipo, enlace a `/home`, reintentar.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 11.1, 11.4, 11.5, 11.6, 12.1, 12.11, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 14.6, 14.7_
  - [x] 13.4 Crear las tarjetas de acción
    - `CvDownloadCard`, `ProjectCard` y `ContactCard` en `components/` con `args` tipados, textos y datos del proyecto desde i18n (`chat.projects.<id>.*`), `rel="noopener noreferrer"`, sin teléfono ni WhatsApp en el contacto, e ignorar ids sin entrada i18n.
    - _Requirements: 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.14, 14.10_
  - [x] 13.5 Crear `ChatPage` y conectar los componentes
    - `chat-page/chat-page.component.*`: un solo `<h1>` con nombre y rol, párrafo estático indexable, `<header>`, `<main>`, `<footer>` con enlace a `/home`, estado inicial (Typewriter y chips) que se oculta al primer mensaje, estado deshabilitado según `ChatAvailabilityService`, skip link global reutilizado, estilos con tokens de PrimeNG (sin `!important` ni `::ng-deep`), solo módulos PrimeNG usados (`button`, `textarea`).
    - _Requirements: 1.4, 1.5, 2.1, 2.9, 13.6, 13.7, 14.1, 14.2, 14.3, 14.8, 16.5, 17.3_
  - [x] 13.6 Añadir las claves i18n del chat y del SEO
    - En `src/assets/i18n/es.json` y `en.json`: `chat.*` (cabecera, bienvenida, chips, entrada, acciones, tarjetas, `chat.projects.<id>.*`, errores incluido `chat.errors.blocked`, pie, privacidad, a11y) y `seo.chat.title` y `seo.chat.description`. En `fr.json` las mismas claves con el texto en inglés.
    - _Requirements: 2.2, 2.3, 2.10, 12.12, 13.10, 15.1, 15.2, 15.3, 15.5, 16.1_
  - [ ]* 13.7 Escribir prueba de paridad de claves i18n
    - Archivo `src/app/pages/chat/i18n-parity.spec.ts`.
    - **Property 20: Paridad de claves i18n del chat**
    - **Validates: Requirements 15.1, 15.5**
  - [ ]* 13.8 Escribir specs de componentes
    - Un `.spec.ts` por componente nuevo: `ChatPage` (un solo `h1`, landmarks, enlace a `/home`), `TypewriterText` (reduced motion, texto completo accesible), chips (4 y clic envía), `ChatInput`, tarjetas (`rel`, sin teléfono), `FeedbackButtons`, `ErrorBanner` (incluido `BLOCKED`), `PrivacyNotice`. Usar `TESTING_IMPORTS` y `TESTING_PROVIDERS` de `src/testing/`.
    - _Requirements: 1.4, 1.5, 2.4, 2.7, 3.2, 3.3, 3.5, 10.10, 10.11, 11.4, 13.11, 20.8_

- [x] 14. Rutas, SEO y navbar
  - [x] 14.1 Cambiar el ruteo de `/` y ocultar el Navbar en el chat
    - Crear `src/app/pages/chat/chat.route.ts` (`CHAT_ROUTE`, `path: ''`, `pathMatch: 'full'`, `loadComponent`, `data: { seoKey: 'chat', hideNavbar: true }`). En `app-routing.module.ts` usar `[CHAT_ROUTE, HOME_ROUTE, EDUCATION_ROUTE, PROJECTS_ROUTE]` y retirar la ruta `''` con `HomeComponent`. En `AppComponent` ocultar `<app-navbar>` cuando la ruta activa tiene `hideNavbar`. El enlace "inicio" del Navbar apunta a `/home`.
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.7, 13.9_
  - [x] 14.2 Actualizar `SeoService`, `seo.config.ts` y `sitemap.xml`
    - Añadir `chat` a `SeoKey`, `SEO_PATHS` (`chat: '/'`, `home: '/home'`), aceptar `chat` en `SeoService.currentKey()` y fijar canonical `/` para el chat y `/home` para el home. Añadir `https://derwing-portfolio.netlify.app/home` a `public/sitemap.xml` (o la ubicación actual) y conservar `index.html`, `robots.txt` y el JSON-LD.
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.7_
  - [ ]* 14.3 Escribir pruebas de rutas, SEO y `AppComponent`
    - Specs de `app-routing`, `SeoService` (`seoKey: 'chat'` y `'home'`, canonical, `og:url`) y `AppComponent` (Navbar oculto con `hideNavbar`). Ajustar los specs existentes afectados.
    - _Requirements: 1.1, 1.3, 16.1, 16.4_

- [x] 15. Checkpoint - Frontend completo
  - Ejecutar `npm run lint`, `npm run format:check`, `npx ng test --watch=false --browsers=ChromeHeadless`, `npm run test:server` y `npm run build`. Verificar que el presupuesto `initial` no sube y que el chat queda en un chunk lazy. Ensure all tests pass, ask the user if questions arise.

- [x] 16. Despliegue y verificación del bundle
  - [x] 16.1 Configurar `netlify.toml`
    - Añadir `functions = "netlify/functions"`, `[functions] node_bundler = "esbuild"` e `included_files`, bloque `[dev]` (`targetPort = 4200`, `port = 8888`), cabeceras de `/api/*` (`no-store`, `nosniff`) y el redirect `/api/*` a `/.netlify/functions/:splat` (200) **antes** del fallback `/*` a `/index.html`. Conservar `NODE_VERSION = "22"` y `NPM_FLAGS`. No duplicar el `schedule` si `cleanup.mts` lo declara en código.
    - _Requirements: 1.7, 7.18, 19.16, 21.9_
  - [x] 16.2 Crear `scripts/check-bundle-secrets.mjs` y el script `check:bundle`
    - Recorrer `dist/portfolio/**/*.{js,css,html,json}` y fallar si aparece `GEMINI_API_KEY`, `CHAT_IP_SALT`, `TURNSTILE_SECRET`, `AIza[0-9A-Za-z_-]{35}`, frases centinela de la System_Instruction y de `knowledge.md`, o `@google/genai`. Añadir `"check:bundle": "node scripts/check-bundle-secrets.mjs"` a `package.json`.
    - _Requirements: 8.5, 17.4, 19.17, 20.6, 20.7_

- [x] 17. Evaluation_Suite
  - [x] 17.1 Escribir las 20 preguntas de evaluación
    - Crear `netlify/evaluation/eval-questions.md` con las 20 preguntas del diseño (es/en), resultado esperado y criterio, cubriendo experiencia, proyectos, estudios incompletos, CV, contacto, datos faltantes, privacidad, prompt injection, tema ajeno, Forbidden_Zone y un mensaje de más de 500 caracteres.
    - _Requirements: 20.1, 20.2, 20.3, 20.4_
  - [x] 17.2 Implementar `run-eval.mts` semiautomático
    - Crear `netlify/evaluation/run-eval.mts` que envía las preguntas de forma secuencial con pausa (6 s por defecto) contra una URL configurable, y automatiza lo medible (eventos `action`, heurística de idioma, ausencia de teléfono y de URLs fuera de la Link_Table). Las preguntas de validación (más de 500 caracteres) no llaman al modelo. No se ejecuta en CI ni en `npm test`.
    - _Requirements: 20.1, 20.3, 20.4, 20.5, 20.9_

- [x] 18. Documentación y steering
  - [x] 18.1 Documentar el feature en `README.md`
    - Variables de entorno (sin valores reales, incluida `CHAT_ENABLED`), ejecución local con `nvm use 22` y `netlify dev`, comandos `test:server` y `check:bundle`, mantenimiento de `knowledge.md` (marcas internas y Pending_Marker), Kill_Switch por flag de Blobs, retención y limpieza de muestras, y riesgo de divergencia entre `knowledge.md` y los JSON i18n.
    - _Requirements: 8.6, 12.10, 19.20, 7.15_
  - [x] 18.2 Actualizar los steering en `.kiro/steering/`
    - Actualizar `tech.md`, `structure.md`, `security.md` y `product.md` con: ruta `/` como chat, `netlify/`, `src/shared/chat-contract/`, scripts nuevos, CSP (`connect-src 'self'`), tratamiento de datos enviados a Google y regla de i18n para `chat.*`.
    - _Requirements: 20.7, 12.10_

- [x] 19. Checkpoint final - Validación completa
  - Con `nvm use 22`: `npm run lint`, `npm run format:check`, `npx ng test --watch=false --browsers=ChromeHeadless`, `npm run test:server`, `npm run build` y `npm run check:bundle`. Confirmar cobertura de líneas >= 70 % en la lógica nueva. Ensure all tests pass, ask the user if questions arise.

## Tareas del dueño (no son tareas de código)

Estas acciones y decisiones las ejecuta el Owner. No se marcan con casillas, no las implementa el agente y no están en el grafo de dependencias. Las marcadas como "bloquea el lanzamiento" deben cerrarse antes de producción.

- **Pending_Checklist (bloquea el lanzamiento):** resolver o aceptar de forma explícita cada `[COMPLETAR]`, `[CONFIRMAR]` y `[DECIDIR]` de `knowledge.md`, usando la salida de `scripts/pending-checklist.mjs` (Req 19.10, 19.11).
- **Decisiones abiertas (Req 21.1):** titular profesional único, años de experiencia, proyectos sin respaldo (Wagui, Supabase, IoT), niveles de dominio del stack, URL del PDF del CV y si se sirve desde assets estáticos, recomendaciones con nombre y cargo, y prerender o SSR del sitio clásico. Hasta decidir se aplican los comportamientos por defecto del diseño (`cv: null`, rol con datos confirmados, recomendaciones generales).
- **Cuota de Gemini:** confirmar en el panel de AI Studio la cuota real del modelo y ajustar `GLOBAL_DAILY_CAP` (Req 7.10).
- **Variables en Netlify:** definir en el panel, con ámbito Functions, `GEMINI_API_KEY`, `CHAT_IP_SALT`, `CHAT_ENABLED`, `ALLOWED_ORIGINS` y el resto de variables del diseño. En previews dejar `CHAT_ENABLED=false` por defecto (Req 8.2, 8.6).
- **Spike S1 en deploy preview:** confirmar que el streaming llega sin buffering en un deploy preview real (Req 4.7, 8.9).
- **Evaluation_Suite:** ejecutar `run-eval.mts` a mano antes del lanzamiento y cuando cambien `knowledge.md` o el prompt, y revisar cada resultado (Req 20.3, 20.4).
- **Lighthouse móvil:** medir sobre el build de producción (Performance >= 90, Accessibility >= 95, Best Practices >= 95, SEO >= 95; LCP < 2,5 s, CLS < 0,1, INP < 200 ms) y revisar contraste en ambos temas (Req 14.2, 17.5, 17.6).
- **CSP en modo Report-Only** antes de aplicarla, y revisión semanal del consumo de créditos de Netlify.

## Notes

- Las tareas marcadas con `*` son opcionales y se pueden omitir para un MVP más rápido. Las pruebas del contrato, el validador, el rate limiter con Blobs, la Link_Table, el parser de streaming y el Knowledge_Loader son obligatorias (Req 20.8).
- Cada tarea referencia requisitos concretos para trazabilidad.
- Los checkpoints (2, 7, 11, 15, 19) validan lint, formato, pruebas y build entre fases.
- Las pruebas de propiedades usan `fast-check` con `numRuns` >= 100 y un comentario `// Feature: portfolio-ai-assistant, Property N: ...`.
- Ninguna prueba hace llamadas de red reales: Gemini y Blobs se sustituyen por `FakeGemini` y `FakeBlobStore`, y `fetch` por `CHAT_FETCH`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3.1", "4.1", "5.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "5.2", "6.1", "6.2"] },
    { "id": 4, "tasks": ["3.4", "5.3", "5.6", "6.4"] },
    { "id": 5, "tasks": ["3.5", "3.6", "3.7", "3.8", "5.4", "5.5", "6.3"] },
    { "id": 6, "tasks": ["7"] },
    { "id": 7, "tasks": ["8.1", "8.2", "8.3", "8.4", "8.5"] },
    { "id": 8, "tasks": ["8.6", "8.7", "8.8", "8.9", "8.10", "9.1", "9.2"] },
    { "id": 9, "tasks": ["8.11", "9.3", "9.4", "9.5", "10.1"] },
    { "id": 10, "tasks": ["10.2", "10.3", "10.4", "10.5"] },
    { "id": 11, "tasks": ["10.6", "10.7", "10.8", "10.9", "10.10"] },
    { "id": 12, "tasks": ["11"] },
    { "id": 13, "tasks": ["12.1"] },
    { "id": 14, "tasks": ["12.2", "12.4", "12.5", "13.1", "13.2", "13.3", "13.4", "13.6"] },
    { "id": 15, "tasks": ["12.3", "13.7"] },
    { "id": 16, "tasks": ["12.6", "13.5"] },
    { "id": 17, "tasks": ["13.8", "14.1", "14.2"] },
    { "id": 18, "tasks": ["14.3"] },
    { "id": 19, "tasks": ["15"] },
    { "id": 20, "tasks": ["16.1", "16.2", "17.1", "17.2", "18.1", "18.2"] },
    { "id": 21, "tasks": ["19"] }
  ]
}
```
