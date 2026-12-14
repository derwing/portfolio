import { ChangeDetectionStrategy, Component } from '@angular/core';
/**
 * Contenedor raíz del chat y de /how-it-works: aporta los tokens `--app-*` (claro y oscuro)
 * y la tipografía del rediseño. El sitio clásico no lo usa y mantiene Sono.
 */
@Component({
  selector: 'app-shell',
  template: '<ng-content />',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppShellComponent {}
