---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{ts,html}"
---
# Angular 21: buenas prácticas

El proyecto usa Angular **21.2.x** con NgModules (componentes existentes con `standalone: false`) y zone.js. El chat (`src/app/pages/chat/`) sigue estas reglas: standalone + OnPush + signals + control flow (`@if/@for` con `track`) + `inject()`. Estas reglas aplican a código nuevo; no migrar el código existente sin que el dueño lo pida.

## Reglas para código nuevo
1. **Standalone** para componentes, directivas y pipes nuevos (por defecto en v19+, no hace falta `standalone: true`):
   ```ts
   @Component({ selector: 'app-x', imports: [CommonModule, TranslateModule, ButtonModule], templateUrl: './x.component.html', changeDetection: ChangeDetectionStrategy.OnPush })
   ```
2. `ChangeDetectionStrategy.OnPush` en todo componente nuevo; estado inmutable.
3. **Lazy loading** de páginas con `loadComponent` / `loadChildren`:
   ```ts
   { path: 'education', loadComponent: () => import('./pages/education/education.component').then(m => m.EducationComponent) }
   ```
4. `inject()` en lugar de constructor para dependencias nuevas (`private readonly http = inject(HttpClient);`).
5. Tipar todo: sin `any`; formularios con **typed forms** (`FormControl<string>`, `NonNullableFormBuilder`).
6. Plantillas existentes usan `*ngFor`/`*ngIf`; mantener ese estilo en ellas. En componentes nuevos usar `@if/@for` (con `track`), `signal()`/`computed()` y `input()`/`output()`. No convertir las plantillas actuales sin pedirlo.
7. Evitar `subscribe` manual. Preferir `async` pipe; si es inevitable, cancelar con `takeUntil(this.destroy$)` y `ngOnDestroy` (o `takeUntilDestroyed` de `@angular/core/rxjs-interop`).
8. Cero lógica pesada en plantillas: no llamar métodos en bindings; usar pipes puros o propiedades.
9. Servicios `providedIn: 'root'`, sin estado mutable público: encapsular en `BehaviorSubject` privado y exponer `asObservable()`.
10. Guards/resolvers funcionales (`CanActivateFn`), no clases.
11. Textos siempre con `translate` pipe y claves en `assets/i18n/{en,es,fr}.json`.
12. Acceso a `window`, `document`, `localStorage` vía inyección (`DOCUMENT`) o `StorageService`, para facilitar tests y futuro SSR.

## Deuda detectada (no corregir sin pedirlo)
- `ProjectsComponent` es un esqueleto vacío con `ngOnInit` vacío.
- `AppComponent` usa `localStorage` directo, `var`, `document.getElementById`, y llama 3 veces a `setDefaultLang` (solo queda la última). Contiene un detector de adblock con `fetch` a googlesyndication sin uso evidente.
- `ThemeService` tiene estado público mutable; `switchTheme` ya no tiene efecto real (busca un `<link id="app-theme">` que se eliminó). El modo oscuro lo da la clase `dark-mode` en `<body>` (`darkModeSelector` de PrimeNG).
- Rutas `home` y `''` duplican `HomeComponent`; `data.authorities` sin guard asociado.
- `provideHttpClient(withInterceptorsFromDi())` se declara en AppModule y en SharedModule (duplicado) y hay comentarios con código muerto.
- Migración sugerida, solo si el dueño la pide: standalone (`ng generate @angular/core:standalone`) → lazy routes → control flow (`ng generate @angular/core:control-flow`) → signals.
