---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{ts,html,scss,css},angular.json"
---
# PrimeNG 15.4.1

## Reglas
- Importar **solo** los módulos usados desde `primeng/<componente>` (nunca `primeng/primeng` ni barrel). Hoy se re-exportan desde `src/app/primeng.module.ts`; añadir ahí los nuevos o, en componentes standalone, importarlos directamente en `imports`.
- Tema: Lara light/dark compilado a `src/theme-lara-*.css`, cargado dinámicamente vía `<link id="app-theme">` en `ThemeService.switchTheme`. PrimeNG 15 no tiene design tokens (llegan en v17+); personalizar solo con variables CSS `--primary-color`, `--surface-*`, etc. en `src/theme-customizations.css`.
- No sobrescribir clases internas `.p-*` con `!important` ni `::ng-deep`. Si es imprescindible, hacerlo en `theme-customizations.css` con un selector acotado y comentar el motivo.
- Layout con PrimeFlex (`grid`, `flex`, `col-*`, `p-*`, `m-*`); evitar mezclar con otro framework CSS.
- Iconos: `pi pi-*` (PrimeIcons). FontAwesome se carga con un kit externo en `index.html`; evitar nuevos usos y preferir PrimeIcons o SVG local.
- `PrimeNGConfig.ripple` ya se activa en `AppComponent`; los textos de componentes PrimeNG (calendar, etc.) se traducen con `primengConfig.setTranslation`.
- Accesibilidad: dar `aria-label` a botones de solo icono (`<button pButton icon="pi pi-moon" aria-label="..."></button>`), `alt` en `p-image` / `p-avatar` con imagen, y verificar foco visible y contraste en ambos temas.
- Carrusel (`p-carousel`): configurar `responsiveOptions` (ya en `ThemeService`), no autoplay agresivo, y dar alternativa de navegación por teclado.
- Antes de subir PrimeNG de versión mayor, leer la guía de migración: v16 cambia estilos/paths y v17 introduce el nuevo sistema de temas.

## Ejemplo
```html
<a pButton class="p-button-text" [href]="exp.link" target="_blank" rel="noopener noreferrer"
   [label]="'section3.read-more' | translate"></a>
```
