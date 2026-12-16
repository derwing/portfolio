# chat-language-match: informe

## Causa raíz
La regla 9 de la System_Instruction ya pedía responder en el idioma del último mensaje, pero era solo una frase débil dentro de un prompt y un `knowledge.md` totalmente en español. Además, `knowledge.md` §9 trae respuestas modelo literales en español (p. ej. "¿De qué proyecto estás más orgulloso?" → "De haber construido apps enfocadas en salvar vidas..."). Con la pregunta en inglés, el modelo copió esa respuesta. El fragmento cortado del screenshot es esa respuesta modelo. Ningún test cubría una pregunta en un idioma distinto al de la interfaz (la evaluación envía `lang` = idioma de la pregunta).

## Cambios (solo `netlify/lib/`; contrato y frontend sin cambios)
- `reply-language.ts` (nuevo): `detectMessageLanguage` (heurística de palabras distintivas es/en; `¿ ¡ ñ` suman a español) y `resolveReplyLanguage(messages, uiLang)`.
- `system-instruction.ts`: `buildSystemInstruction(lang, knowledge, replyLang = lang)`. La regla 9 ahora ordena "Responde SIEMPRE en {ESPAÑOL|INGLÉS (ENGLISH)}", aclara que reglas y conocimiento están en español, que hay que traducir todo (incluidas las respuestas modelo) y que no se traducen nombres propios.
- `chat-handler.ts`: calcula `resolveReplyLanguage(messages, lang)` y lo pasa al builder.
- Tests: `reply-language.spec.ts` (nuevo), casos en `system-instruction.spec.ts` y `chat-handler.spec.ts` (pregunta en inglés con UI es, pregunta en español con UI en, ambigua).

## Decisiones
- Idioma = el del último mensaje del visitante (no del historial ni de las respuestas del modelo), decidido en el servidor de forma determinista y no dejado al modelo.
- Ambiguo (p. ej. "CV?", un nombre propio), vacío u otro idioma (francés, alemán): se usa el idioma de interfaz enviado por el cliente (es/en; el frontend ya mapea fr a en). El idioma de interfaz sigue en el contrato y solo es respaldo; la pregunta gana siempre.
- Umbral: el idioma ganador necesita al menos 2 puntos y doblar al otro, para que un mensaje en francés no puntúe como español por palabras compartidas (se excluyeron `es`, `son`, `me`, `te`, `se`, `no`).
- Sin cambios en `knowledge.md`, Link_Table, sanitizer ni herramientas: el modelo sigue sin aportar URLs. Sin textos nuevos visibles, así que no hay claves i18n.
- Limitación: heurística de palabras; un mensaje muy corto y ambiguo cae al idioma de interfaz. Mensaje mixto en proporciones parecidas también.

## Verificación (nvm use 22)
- `npm run lint`: sin errores.
- `npm run test:server`: 22 archivos, 197 tests pasan.
- `npm test -- --watch=false --browsers=ChromeHeadless`: 234 de 234 (sin cambios en `src/`).
- `npm run build && npm run check:bundle`: build OK (solo el aviso de presupuesto ya aceptado), `check:bundle OK`.
- `npm run format:check`: OK.
- NO verificado contra Gemini real: requiere `GEMINI_API_KEY` y no se leyó `.env`. Los tests comprueban la instrucción enviada al modelo, no la respuesta. Recomendado: tras desplegar, preguntar en inglés "Which project are you most proud of?" con la UI en español y en inglés. Para `run-eval.mts` convendría añadir una pregunta con idioma de interfaz distinto al de la pregunta (hoy envía `lang` = idioma de la pregunta); no se hizo para no ampliar el alcance.
