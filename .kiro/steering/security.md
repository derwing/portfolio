---
inclusion: always
---
# Seguridad

## Reglas verificables
- Prohibido `[innerHTML]` con datos no controlados y `bypassSecurityTrust*`. Verificar: `grep -rn "innerHTML\|bypassSecurityTrust" src/app` (hoy sin resultados; el chat pinta Markdown con un parser propio a AST y `markdown-view` solo usa nodos de plantilla). Si hace falta HTML, dejar que Angular sanitice; no desactivar la sanitización.
- Todo `<a target="_blank">` lleva `rel="noopener noreferrer"` (aplicado en todos los templates). Verificar: `grep -rn 'target="_blank"' src/app | grep -v noopener` (sin resultados).
- Enlaces externos solo `https://`. No construir `href` desde parámetros de URL o JSON sin validar el esquema (bloquear `javascript:`).
- Sin secretos, tokens ni claves en el repo, `environment*.ts`, JSON de i18n o `index.html`. Un build de frontend es público: lo que esté ahí lo ve cualquiera. IDs públicos (p. ej. gtag) son aceptables, pero documentarlos.
- `localStorage` solo para preferencias (tema, idioma). Nunca guardar datos personales ni tokens. Validar lo leído antes de usarlo: el idioma se valida con `resolveLanguage` (`services/language.ts`, ∈ {en,es,fr}, con tests); `themeMode` ya solo acepta `lara-dark`.
- Scripts de terceros: minimizar. Hoy se cargan FontAwesome kit, Google Fonts, animate.css (cdnjs) y Google Tag Manager desde `index.html`. Para animate.css y fuentes preferir paquete npm / self-host; si queda un CDN, usar `integrity` (SRI) y `crossorigin`.
- Cualquier `fetch`/`HttpClient` nuevo: solo HTTPS, sin enviar datos personales, manejar errores.
- Asistente de IA: el frontend solo llama a `/api/*` del mismo origen (`connect-src 'self'`); nunca a Google directamente. Los secretos (`GEMINI_API_KEY`, `CHAT_IP_SALT`) viven solo en variables de Netlify con ámbito Functions. El `.env` local está en `.gitignore` (solo se versiona `.env.example`); no leerlo ni imprimirlo.
- `src/resources/knowledge.md` es público en la práctica (se empaqueta y alimenta al modelo): sin teléfono, dirección, correos privados ni datos de empleadores o clientes.
- El chat envía a Google (Gemini) el mensaje y el historial reciente; el aviso de privacidad del chat lo declara. La IP solo se guarda como hash con sal (`CHAT_IP_SALT`) y las muestras se limpian con `cleanup`.
- Los enlaces del chat salen de la Link_Table y pasan por `link-sanitizer` (solo `https://` y rutas internas); el modelo no aporta URLs.
- Verificar tras cada build: `npm run build && npm run check:bundle` (falla si aparecen claves o nombres de variables secretas en `dist/portfolio`).
- Si se añade un formulario de contacto: usar un servicio externo con captcha/rate limit; nunca exponer claves privadas en el cliente.

## Dependencias
- Ejecutar `npm audit --omit=dev` antes de cada release y revisar resultados. Angular 21 tiene soporte activo; mantenerse en una versión con soporte (Angular 22 requiere Node 22.22+/24.15+). Las vulnerabilidades restantes están en dependencias de desarrollo/build y se documentan en `.agents/tasks/upgrade-angular-primeng/report.md`.
- Commitear `package-lock.json`; usar `npm ci` en CI. No usar `npm audit fix --force` sin revisar.
- Activar Dependabot/Renovate cuando exista repo remoto con CI.

## Cabeceras y CSP (configurar en el hosting, no en Angular)
Recomendadas: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY` (o `frame-ancestors 'none'`).
CSP base a adaptar a los orígenes reales (`index.html` tiene scripts inline de gtag y estilos de Google Fonts/cdnjs; PrimeNG 21 inyecta los estilos del tema en tiempo de ejecución; para quitar `style-src 'unsafe-inline'` hay que configurar un nonce (`providePrimeNG({ csp: { nonce } })`) y usarlo también en Angular (`ngCspNonce`)):
```
default-src 'self'; script-src 'self' https://www.googletagmanager.com https://kit.fontawesome.com;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com;
font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://www.google-analytics.com;
frame-ancestors 'none'; base-uri 'self'
```
Probar siempre en modo Report-Only antes de aplicarla. El hosting es Netlify; `netlify.toml` solo fija hoy `Cache-Control: no-store` y `nosniff` en `/api/*`, la CSP sigue pendiente.
- Analytics: informar al visitante o respetar Do Not Track si se amplía el uso.
