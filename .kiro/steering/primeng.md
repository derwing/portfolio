---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{ts,html,scss,css},angular.json"
---
# PrimeNG 21.1.10 (MIT; no subir a 22 sin licencia PrimeUI)

## Reglas
- Importar **solo** los módulos usados desde `primeng/<componente>` (nunca `primeng/primeng` ni barrel). Hoy se re-exportan desde `src/app/primeng.module.ts`; añadir ahí los nuevos o, en componentes standalone, importarlos directamente en `imports`.
- Tema: sistema de design tokens de `@primeuix/themes`. En `app.module.ts`, `providePrimeNG({ theme: { preset, options: { darkModeSelector: '.dark-mode' } } })` con preset Lara y primario teal (`definePreset`). El modo oscuro se activa con la clase `dark-mode` en `<body>`. Personalizar cambiando el preset (tokens `semantic`, `colorScheme`), no con CSS suelto.
- `src/theme-customizations.css` es una capa de compatibilidad: redefine las variables de PrimeFlex 3 (`--primary-color`, `--surface-*`, `--blue-500`...) a partir de los tokens `--p-*`. Si se añade un color o variable que PrimeFlex use, mapearlo ahí. No volver a usar `<link>` de temas CSS ni `primeng/resources` (no existen desde v18).
- No sobrescribir clases internas `.p-*` con `!important` ni `::ng-deep`. Si es imprescindible, hacerlo en `theme-customizations.css` con un selector acotado y comentar el motivo.
- Layout con PrimeFlex (`grid`, `flex`, `col-*`, `p-*`, `m-*`); evitar mezclar con otro framework CSS.
- Iconos: `pi pi-*` (PrimeIcons). FontAwesome se carga con un kit externo en `index.html`; evitar nuevos usos y preferir PrimeIcons o SVG local.
- El servicio es `PrimeNG` (de `primeng/config`, antes `PrimeNGConfig`). `AppComponent` activa el ripple con `primengConfig.ripple.set(true)`; los textos de componentes (calendar, etc.) se traducen con `primengConfig.setTranslation`.
- Accesibilidad: dar `aria-label` a botones de solo icono (`<button pButton icon="pi pi-moon" aria-label="..."></button>`), `alt` en `p-image` / `p-avatar` con imagen, y verificar foco visible y contraste en ambos temas.
- Carrusel (`p-carousel`): configurar `responsiveOptions` (ya en `ThemeService`), no autoplay agresivo, y dar alternativa de navegación por teclado.
- Antes de subir PrimeNG de versión mayor, leer la guía de migración en primeng.dev. Componentes con riesgo de cambios en este proyecto: `p-carousel`, `p-timeline`, `p-dialog`, `p-scrolltop`, `p-card` con `p-header`, `pButton` con `p-button-text`. Revisar en tema claro y oscuro.

## Ejemplo
```html
<a pButton class="p-button-text" [href]="exp.link" target="_blank" rel="noopener noreferrer"
   [label]="'section3.read-more' | translate"></a>
```
