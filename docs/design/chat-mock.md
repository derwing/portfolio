# Mock de diseño del chat (referencia)

Mock HTML que aportó el dueño como **propuesta de diseño y distribución**. No se copia tal cual:

- Los textos y datos son de ejemplo (NovaPay, NestJS, PostgreSQL, pgvector, RAG, embeddings, "v2.4", "0.42s · RAG", tags de respuesta). No reflejan al dueño ni la arquitectura real (Gemini + `knowledge.md` inyectado, sin RAG).
- Usa Tailwind por CDN, Material Symbols y `innerHTML`: nada de eso entra al proyecto. Se traslada a los componentes Angular existentes con tokens de PrimeNG, PrimeIcons y la paleta de `docs/design/palette.md`.
- El enlace "Languages" del header (icono `schema`) es un error del mock: ahí va el selector de idioma actual.
- El avatar "DM" no se usa (no hay foto).

## Tokens del mock

- Colores claro: primary `#0f766e`, on-primary `#ffffff`, primary-container `#115e59`, secondary (acento) `#c2410c`, background/surface `#f8fafc`, surface-container-lowest `#ffffff`, surface-container-low `#f1f5f9`, surface-container `#e2e8f0`, on-surface `#334155`, surface-variant `#f0fdfa`, on-surface-variant `#475569`, outline `#64748b`, outline-variant `#e2e8f0`, error `#ba1a1a`.
- Colores oscuro: primary `#2dd4bf`, on-primary `#0f172a`, secondary `#fb923c`, background/surface `#020617`, surface-container-lowest `#0f172a`, surface-container-low `#1e293b`, surface-container-high `#334155`, on-surface `#f8fafc`, surface-variant `#042f2e`, on-surface-variant `#94a3b8`, outline `#64748b`, outline-variant `#334155`, error `#ffb4ab`.
- Radios: sm 6px, md 12px, lg 16px, xl 20px, full 9999px.
- Espaciado: 4, 8, 16, 24, 32, sección 48px.
- Tipografía: display/headline/title en **Outfit** (500–700); body/label en **Geist** (400–600); mono en **Geist Mono** (400–500).
  - display-lg 40/48 −0.5 600 (móvil 28/36); headline-lg 28/36; headline-md 22/28; title-md 18/24 600; body-lg 16/26; body-md 14/22; label-lg 14/20 500; label-sm 12/16 500; mono-sm 12/16 500.
- Transiciones: state-change 120ms ease-out; surface-enter 240ms cubic-bezier(0.2,0,0,1); surface-exit 160ms cubic-bezier(0.3,0,1,1).

## Estructura del mock

1. **Header sticky** (borde inferior sutil, max-width ~64rem):
   - Izquierda: nombre "Derwing Medina" (title-md) + chip mono "Full Stack Developer" (fondo surface-variant) + subtítulo body-md "Angular · Flutter · Firebase".
   - Derecha: acción con icono (aquí: selector de idioma) y botón pill con borde "Ver el portafolio clásico" (icono `web`).
2. **Main** (max-width ~48rem, centrado, gap 32px):
   - **Saludo:** badge pill mono con icono `auto_awesome` ("Asistente profesional · …"), `<h1>` display-lg "Hola, soy el asistente de Derwing Medina", párrafo body-lg en on-surface-variant.
   - **Hilo:** burbuja de usuario alineada a la derecha, fondo primary, texto on-primary, radio xl con esquina inferior derecha sm. Respuesta del asistente en **tarjeta** (borde outline-variant, fondo surface-container-lowest, padding 24px, sombra sm): header con icono `smart_toy` en círculo surface-variant + título "Respuesta del asistente" (+ etiqueta mono a la derecha); cuerpo body-lg con párrafos, negritas y lista; footer con borde superior: tags mono (izquierda) y botón "Copiar" con icono (derecha).
   - **Composer:** tarjeta redondeada xl con icono `auto_awesome` a la izquierda, input sin borde, botón circular 40px primary con flecha hacia arriba; foco: borde primary + ring primary/20.
   - **Preguntas sugeridas:** label-sm "Preguntas sugeridas" y cuadrícula 1 col (móvil) / 2 col (sm+) de botones con icono a la izquierda, borde outline-variant, radio md; hover borde primary y fondo surface-variant. La pregunta del CV usa el color de acento (icono `download`).
   - **Tarjeta "¿Cómo funciona este asistente?":** fondo surface-container-low, borde, padding 24px; icono `hub` en acento + título title-md; párrafo body-md; fila de chips mono con flechas (pipeline); a la derecha (o abajo en móvil) botón pill "Ver info técnica y diagramas" con flecha.
3. **Footer mínimo** con borde superior: "Derwing Medina · Desarrollador Full Stack".

## Decisiones de implementación (FEAT-001)
- **Fuentes:** segundo `<link>` de Google Fonts en `src/index.html` (Outfit, Geist, Geist Mono, `display=swap`) reutilizando los preconnect. Se carga en todo el sitio porque cargarla solo en el chat exigiría JS o dependencias; `media="print" onload` se descartó por la CSP prevista. `font-family` solo se aplica dentro de `app-shell`; el sitio clásico mantiene Sono.
- **Tokens:** `src/app/pages/chat/chat-tokens.scss` (mixins `light`, `dark`, `sr-only`, `reduced-motion`) aplicados por `AppShellComponent` (`<app-shell>`), que es la raíz del chat y de `/how-it-works`.
- **`/how-it-works` (FEAT-002):** página standalone lazy dentro de `app-shell` con `app-site-header` (sin identidad; botón "Volver al chat" a `/`). Un h1, diagrama por idioma (es: `ai-assistant-architecture.*`; en y fr: `.en.*`) con `<picture>` webp + png, tamaño real 1800x1080 y alt traducido, enlace al SVG a tamaño completo, y tarjetas técnicas (frontend, backend, IA, datos, seguridad, calidad, repositorio) con textos en `howItWorks.*`. Sin valores de límites, sal ni secretos.
