# samples:export (iteración 1, sin commit)

QUESTIONS_STORED: YES (store `chat-samples`, muestra del 20 %, retención 30 días).

## Cambios
- `netlify/lib/samples-export.ts`: `isQuestionSample` y `samplesToCsv` (columnas fecha, idioma, pregunta; reutiliza `csvCell` de `gaps.ts`, con protección contra fórmulas). Solo importa tipos y `gaps.ts`, para cargarse con el type stripping de Node 22.
- `netlify/lib/samples-export.spec.ts`: validación de forma, orden, BOM, escape de comillas y apóstrofo en `=...`.
- `scripts/export-samples.mjs`: copia del patrón de `export-gaps.mjs` (`--preview`, `--since`, `--out`, `NETLIFY_SITE_ID`/`NETLIFY_AUTH_TOKEN`, Node >= 22.6, salida en `exports/samples-[preview-]AAAA-MM-DD.csv`). Filtra `--since` con `key.slice(0, 8)`; las claves son `{yyyymmdd}/{uuid}` sin prefijo `samples/`.
- `package.json`: script `samples:export`. `README.md`: comando y sección nueva junto a `gaps:export`.
- El CSV nunca incluye IP, hash ni cabeceras (el registro no los tiene). Aviso: el texto no se filtra, puede contener datos personales escritos por el visitante (documentado en README).

## Verificación (Node 22)
- `npm run lint`: sin errores.
- `npm run test:server`: 21 archivos, 175 tests pasan.
- `npm run format:check`: OK.
- Carga de `samples-export.ts` con Node 22 (type stripping) comprobada. No se ejecutó el script contra Netlify (sin credenciales).
