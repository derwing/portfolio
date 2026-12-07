---
inclusion: always
---
# Producto: portafolio personal de Derwing

Sitio web estático (SPA) que presenta experiencia laboral, estudios, proyectos, cursos, recomendaciones y productos. Objetivo: impresionar a reclutadores y equipos técnicos en las aplicaciones a vacantes planeadas.

## Audiencia
- Reclutadores y hiring managers (leen en menos de 1 minuto, suelen entrar desde móvil o LinkedIn).
- Líderes técnicos que revisan calidad del código y del sitio.

## Contenido actual (rutas)
`/` y `/home` (hero, áreas de trabajo, experiencia, últimos proyectos y cursos, recomendaciones), `/education`, `/projects` (hoy es un placeholder "projects works!"). Textos en 3 idiomas: en, es, fr (`src/assets/i18n/*.json`). Tema claro/oscuro (lara-light / lara-dark).

## Reglas de producto
- Todo texto visible va en los JSON de i18n, nunca hardcodeado. Al añadir una clave, añadirla en `en`, `es` y `fr`.
- Lo más importante (rol, stack, contacto, CV, enlaces a GitHub/LinkedIn) debe verse sin scroll en móvil.
- No publicar datos sensibles: teléfono, dirección, correos privados, información confidencial de empleadores o clientes.
- Mantener claro el nombre y rol del dueño en `<title>` y meta tags (ver `performance-seo-a11y.md`).
- Cambios de contenido no deben requerir tocar lógica: preferir datos en JSON o constantes tipadas.
