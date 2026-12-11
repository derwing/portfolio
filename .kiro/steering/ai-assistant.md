---
inclusion: fileMatch
fileMatchPattern: "netlify/**,src/app/pages/chat/**,src/shared/chat-contract/**,src/resources/knowledge.md"
---
# Asistente de IA (spec `portfolio-ai-assistant`)
Spec en `.kiro/specs/portfolio-ai-assistant/` (requirements, design, tasks). Leerlo antes de cambiar comportamiento.
## Reglas clave
- **Fuente única:** `src/resources/knowledge.md` es la única fuente de hechos del asistente. Si cambia un dato, cambiarlo ahí y revisar la divergencia con los JSON i18n del sitio clásico.
- **Marcas internas:** `knowledge.md` usa marcas internas y Pending_Markers (`[COMPLETAR]`, `[CONFIRMAR]`, `[DECIDIR]`). Se filtran antes de llegar al modelo y nunca se muestran al visitante.
- **Link_Table:** todo enlace que ve el usuario sale de la Link_Table (`netlify/lib/link-table.ts`). El modelo no inventa ni aporta URLs; el frontend las valida con `link-sanitizer`.
- **Forbidden_Zone:** no revelar teléfono, dirección, correos privados ni datos confidenciales de empleadores o clientes.
- **Sin `innerHTML`:** el Markdown se parsea a AST propio y se pinta con nodos de plantilla.
- **Idiomas:** el chat solo responde en es/en. Textos de interfaz en `chat.*` (en, es, fr).
- **Backend:** la lógica va en `netlify/lib/` con specs Vitest; las funciones de `netlify/functions/` son finas. Contrato compartido en `src/shared/chat-contract/`. Kill_Switch por flag de Blobs y `CHAT_ENABLED`; en previews `CHAT_ENABLED=false` por defecto.
- **Secretos:** `GEMINI_API_KEY` y `CHAT_IP_SALT` solo en Netlify. Verificar con `npm run check:bundle`.
- **Node 22:** `nvm use 22` para `netlify dev`, `test:server` y los scripts.
## Antes del lanzamiento
- Cerrar la **Pending_Checklist**: `npm run pending:checklist` debe quedar sin pendientes sin aceptar de forma explícita.
- **No mergear a `main` hasta cerrarla** (main despliega a producción).
- Ejecutar la Evaluation_Suite a mano (`netlify/evaluation/run-eval.mts`) cuando cambien `knowledge.md` o el prompt, y revisar Lighthouse móvil y la CSP en Report-Only.
