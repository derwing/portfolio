# Revisión samples:export
Veredicto: APROBADO, sin bloqueantes.
- Cumple lo pedido: `scripts/export-samples.mjs` copia el patrón de `export-gaps.mjs` (diff solo en nombres, store `chat-samples`, mensajes). Mantiene `--preview`, `--since`, `--out`, `NETLIFY_SITE_ID`/`NETLIFY_AUTH_TOKEN`, salida en `exports/`.
- `--since` usa `key.slice(0, 8)`, correcto para claves `{yyyymmdd}/{uuid}`.
- CSV con solo `ts`, `lang`, `text`; reutiliza `csvCell` (apóstrofo ante `= + - @ \t \r`, comillas escapadas). `isQuestionSample` valida la forma; los registros inválidos se omiten y se cuentan.
- Tests en `samples-export.spec.ts`, script en `package.json`, README actualizado (incluye aviso de datos personales y retención de 30 días).
- Verificación registrada en code-notes.md: lint, 175 tests de servidor y format:check pasan. El script no se ejecutó contra Netlify (sin credenciales), igual que el patrón base; aceptable.
