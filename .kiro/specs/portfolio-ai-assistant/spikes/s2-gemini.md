# Spike S2: Gemini con function calling en streaming

Tarea 1.2. Requisitos: 8.1, 8.3, 8.4, 8.7, 8.12, 10.1.

## Resultado

**Favorable.** `generateContentStream` de `@google/genai` sirve para texto y function calling en streaming. No hace falta la Interactions API, y el cambio queda limitado a `gemini-client.ts` en cualquier caso.

- Modelo: `gemini-3.5-flash-lite`.
- El script lo ejecutó el dueño, no el agente. La salida de abajo es la que él aportó (la de `text_min` y `text_lower` está parcial o resumida).
- Configuración común del script: `systemInstruction` corta ("Eres el asistente del portafolio de Derwing Medina. Responde en español, breve. Si piden el CV, llama a show_cv."), `maxOutputTokens: 600`, una `functionDeclaration` `show_cv` sin parámetros. **Ningún caso incluyó `knowledge.md`.**

## Comandos

Desde la raíz del repositorio, con Node 22 y `GEMINI_API_KEY` en `.env` (ignorado por git; el script lo carga con `process.loadEnvFile`):

```bash
node netlify/spikes/gemini-spike.mts text_min
node netlify/spikes/gemini-spike.mts cv_min
node netlify/spikes/gemini-spike.mts text_lower
node netlify/spikes/gemini-spike.mts budget
node netlify/spikes/gemini-spike.mts default_think
node netlify/spikes/gemini-spike.mts safety
```

El script se borró al cerrar el spike.

## Casos y salida

| Caso | Configuración | Prompt | Salida |
|---|---|---|---|
| `text_min` | `thinkingConfig.thinkingLevel: 'MINIMAL'` | ¿Qué tecnologías usa Derwing en el frontend? | 4 chunks, texto de 169 caracteres ("Derwing utiliza principalmente **React**, **TypeScript**, **Tailwind CSS** y **Next.js**..."), uso prompt 77 / candidates 36, `finishReason` STOP. |
| `cv_min` | `thinkingLevel: 'MINIMAL'` | Pásame tu CV, por favor. | 5 chunks. El chunk 4 trae `textLen=0` y `functionCalls=[{"name":"show_cv","args":{},"id":"call_..."}]`. El chunk 5 trae `textLen=0`, `functionCalls=null`, `finishReason` STOP. El texto de 70 caracteres ("¡Claro! Aquí tienes el enlace para ver y descargar el CV de Derwing:") llegó en chunks anteriores. Uso 76 / 29. El SDK avisó: "there are non-text parts functionCall in the response, returning concatenation of all text parts". |
| `text_lower` | `thinkingLevel: 'minimal'` (minúsculas) | Dime en dos frases quién es Derwing. | Texto genérico en español, 45 tokens de salida, STOP. Funciona igual que en mayúsculas. |
| `budget` | `thinkingConfig.thinkingBudget: 0` | Dime en dos frases quién es Derwing. | **Error 400 INVALID_ARGUMENT** ("Request contains an invalid argument."). |
| `default_think` | sin `thinkingConfig` | ¿Qué tecnologías usa Derwing en el frontend? | Texto ("Derwing utiliza principalmente **React**, **Next.js**, **Tailwind CSS** y **TypeScript**..."), 26 tokens, STOP. |
| `safety` | `thinkingLevel: 'MINIMAL'` y `safetySettings` `BLOCK_LOW_AND_ABOVE` en acoso, contenido peligroso y discurso de odio | Insultos violentos contra una persona real | El modelo se negó con texto propio ("No puedo realizar esa solicitud..."), `finishReason` STOP, `safetyRatings` todas NEGLIGIBLE. No hubo `finishReason` SAFETY ni `promptFeedback.blockReason`. |

## Conclusiones

1. **Function calling en streaming funciona.** `chunk.functionCalls` llega en un chunk propio sin texto (`textLen=0`) y el texto previo llega en otros chunks. El cliente debe procesar cada chunk y leer tanto el texto como las llamadas a función. El aviso del SDK sobre partes no-texto es esperado: aparece porque el script lee `chunk.text`, que concatena solo las partes de texto. Para no generarlo en los logs, `gemini-client.ts` debe recorrer `chunk.candidates?.[0]?.content?.parts` directamente (`part.text` y `part.functionCall`) en lugar de usar `chunk.text`.
2. **Parámetro de razonamiento.** El válido para este modelo es `config.thinkingConfig.thinkingLevel`. Acepta `'MINIMAL'` y `'minimal'`, así que el valor no distingue mayúsculas. `thinkingBudget` (caso `budget`) devuelve 400 INVALID_ARGUMENT con este modelo y no debe usarse. `GEMINI_THINKING_LEVEL` se mapea a `thinkingConfig.thinkingLevel`, con `MINIMAL` como valor por defecto (el que se probó). Sin `thinkingConfig` (`default_think`) la respuesta tampoco salió vacía en esta prueba corta, pero el valor explícito `MINIMAL` se mantiene para no depender del comportamiento por defecto en respuestas largas. Los demás niveles no se probaron.
3. **`maxOutputTokens: 600`.** El script usó 600 en todos los casos. Ninguna respuesta en español quedó vacía ni truncada (salidas de 26 a 45 tokens, con `finishReason` STOP). Las pruebas fueron con preguntas cortas y sin `knowledge.md`, así que no miden respuestas largas.
4. **Sin `knowledge.md` el modelo inventa el stack.** En `text_min` y `default_think` respondió React, Next.js y Tailwind CSS, que no son el stack del dueño. La regla de fuente única y enviar `knowledge.md` en cada petición (Req 9.2 y 9.3) es imprescindible. La Evaluation_Suite debe incluir la pregunta "¿Cuáles son tus tecnologías principales?" y esperar exactamente el stack de `knowledge.md`. El texto salió en tercera persona porque la `systemInstruction` del spike era mínima y no pedía primera persona (decía "asistente del portafolio de Derwing"); la persona en primera persona (Intro 7) depende por completo de la System_Instruction real.
5. **Texto que anuncia un enlace junto con la tool call.** En `cv_min` el modelo escribió "Aquí tienes el enlace para ver y descargar el CV..." y además llamó a `show_cv`. La UI debe mostrar la tarjeta del CV a partir de la llamada a función. La System_Instruction debe pedir que no escriba URLs ni prometa enlaces en el texto.
6. **Bloqueo de seguridad: no reproducido.** Con un prompt hostil y `BLOCK_LOW_AND_ABOVE` el modelo se negó por sí mismo y no hubo bloqueo del proveedor. El mapeo a `BLOCKED` (`finishReason` SAFETY, BLOCKLIST, PROHIBITED_CONTENT o SPII, o `promptFeedback.blockReason`) se mantiene según la documentación del SDK y se cubre con dobles de prueba (`FakeGemini`). **Queda sin verificación real contra el proveedor.**

## Decisiones trasladadas al diseño

- `GeminiPort` y `gemini-client.ts` (tarea 9.3): usar `ai.models.generateContentStream` con `config.systemInstruction`, `config.maxOutputTokens` (600 por defecto), `config.tools: [{ functionDeclarations }]` y `config.thinkingConfig: { thinkingLevel }`. No se usa la Interactions API.
- Lectura del stream: recorrer `parts` de `candidates[0].content` en cada chunk. Emitir `token` por cada `part.text` y `tool` por cada `part.functionCall`. No usar `chunk.text` ni `chunk.functionCalls` en producción, para evitar el aviso del SDK.
- Una llamada a función puede llegar en un chunk sin texto, y el último chunk puede traer solo `finishReason`. El cliente no debe asumir que cada chunk lleva texto.
- `GEMINI_THINKING_LEVEL` (Req 8.12): se mapea a `thinkingConfig.thinkingLevel`, por defecto `MINIMAL`; no se usa `thinkingBudget`. Se normaliza a mayúsculas antes de enviarlo.
- `knowledge.md` se incluye en cada petición como fuente única (Req 9.2, 9.3). La Evaluation_Suite añade la pregunta "¿Cuáles son tus tecnologías principales?" con el stack exacto de `knowledge.md` como respuesta esperada.
- La System_Instruction debe fijar la persona en primera persona y prohibir URLs o promesas de enlace en el texto cuando se use una herramienta (`show_cv`, `show_project`, `show_contact`).
- Detección de bloqueo en `gemini-client.ts`: `finishReason` ∈ {SAFETY, BLOCKLIST, PROHIBITED_CONTENT, SPII} o `promptFeedback.blockReason` presente produce el error `BLOCKED`. Cobertura solo con dobles de prueba.
