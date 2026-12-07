---
inclusion: fileMatch
fileMatchPattern: "src/**/*.{ts,html}"
---
# Angular 15.2: buenas prácticas

El proyecto usa Angular **15.2.10** con NgModules. Las reglas se limitan a lo disponible en 15.2.

## Reglas para código nuevo
1. **Standalone** para componentes, directivas y pipes nuevos:
   ```ts
   @Component({ standalone: true, selector: 'app-x', imports: [CommonModule, TranslateModule, ButtonModule], templateUrl: './x.component.html', changeDetection: ChangeDetectionStrategy.OnPush })
   ```
2. `ChangeDetectionStrategy.OnPush` en todo componente nuevo; estado inmutable.
3. **Lazy loading** de páginas con `loadComponent` / `loadChildren`:
   ```ts
   { path: 'education', loadComponent: () => import('./pages/education/education.component').then(m => m.EducationComponent) }
   ```
4. `inject()` en lugar de constructor para dependencias nuevas (`private readonly http = inject(HttpClient);`).
5. Tipar todo: sin `any`; formularios con **typed forms** (`FormControl<string>`, `NonNullableFormBuilder`).
6. Plantillas con `*ngFor="let x of xs; trackBy: trackById"` y `*ngIf ... else`. No usar `@if/@for/@defer` ni `signal()` (no existen en 15.2).
7. Evitar `subscribe` manual. Preferir `async` pipe; si es inevitable, cancelar con `takeUntil(this.destroy$)` y `ngOnDestroy` (`takeUntilDestroyed` llega en v16).
8. Cero lógica pesada en plantillas: no llamar métodos en bindings; usar pipes puros o propiedades.
9. Servicios `providedIn: 'root'`, sin estado mutable público: encapsular en `BehaviorSubject` privado y exponer `asObservable()`.
10. Guards/resolvers funcionales (`CanActivateFn`), no clases.
11. Textos siempre con `translate` pipe y claves en `assets/i18n/{en,es,fr}.json`.
12. Acceso a `window`, `document`, `localStorage` vía inyección (`DOCUMENT`) o `StorageService`, para facilitar tests y futuro SSR.

## Deuda detectada (no corregir sin pedirlo)
- `ProjectsComponent` es un esqueleto vacío con `ngOnInit` vacío.
- `AppComponent` usa `localStorage` directo, `var`, `document.getElementById`, y llama 3 veces a `setDefaultLang` (solo queda la última). Contiene un detector de adblock con `fetch` a googlesyndication sin uso evidente.
- `ThemeService` tiene estado público mutable y cambia el tema reemplazando `href` de un `<link>`.
- Rutas `home` y `''` duplican `HomeComponent`; `data.authorities` sin guard asociado.
- Dos `HttpClientModule` (AppModule y SharedModule) y comentarios con código muerto.
- Migración sugerida, en orden: lint → standalone (`ng generate @angular/core:standalone`) → lazy routes → actualizar a Angular 16/17+ para signals y control flow.
