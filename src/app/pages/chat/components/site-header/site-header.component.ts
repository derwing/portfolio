import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ThemeService } from '../../../../services/theme.service';
import { LanguageSwitcherComponent } from '../language-switcher/language-switcher.component';
/**
 * Cabecera compartida del chat y de /how-it-works. Sin avatar ni h1 (el h1 lo aporta cada página).
 * Slots: `[headerStart]` (izquierda, p. ej. botón volver; con `identity=false` reemplaza el nombre)
 * y `[headerActions]` (derecha, antes del selector de idioma, p. ej. "Nueva conversación").
 */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, TranslatePipe, LanguageSwitcherComponent],
  templateUrl: './site-header.component.html',
  styleUrl: './site-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SiteHeaderComponent {
  /** Muestra nombre, rol y stack. */
  readonly identity = input(true);
  private readonly theme = inject(ThemeService);
  protected readonly dark = signal(this.theme.darkMode);
  protected toggleTheme(): void {
    this.dark.set(this.theme.toggleDarkMode());
  }
}
