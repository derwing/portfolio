# Revisión chat-language-match
Veredicto: APROBADO. Sin bloqueadores.

- Causa raíz plausible y documentada: la regla 9 era débil y las respuestas modelo de knowledge.md §9 están en español.
- Corrección: el servidor detecta el idioma del último mensaje del visitante (`reply-language.ts`, es/en, con respaldo al idioma de interfaz) y `buildSystemInstruction` ordena responder en ese idioma y traducir las respuestas modelo. Todo queda en `netlify/lib/`. El contrato, el Link_Table, el sanitizer y las herramientas no cambian, y el modelo sigue sin aportar URLs.
- La pregunta del ejemplo ("Which project are you most proud of?") puntúa en≥4 y es=0, así que se detecta como inglés.
- Sin dependencias, textos visibles, secretos ni datos sensibles nuevos. `replyLang` se valida con `isInstructionLang`.
- Tests: `reply-language.spec.ts` nuevo y casos añadidos en `system-instruction.spec.ts` y `chat-handler.spec.ts` (pregunta en inglés con UI es, pregunta en español con UI en, ambigua).
- Evidencia registrada en report.md: lint OK, test:server 197 OK, Karma 234/234, build y check:bundle OK, format:check OK. No se reejecutaron.
- La verificación contra Gemini real NO se hizo, y el informe lo declara de forma explícita. Es una limitación aceptada: requiere la clave y no se debe leer `.env`.
- Limitación no bloqueante: los mensajes cortos, ambiguos o sin tildes caen al idioma de interfaz.
