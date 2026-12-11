import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES, resolveLanguage } from '../../../../services/language';
import type { SupportedLanguage } from '../../../../services/language';
import { StorageService } from '../../../../services/storage.service';

/**
 * Selector de idioma del chat. Guarda la elección con la misma clave que usa el Navbar del
 * sitio clásico (`portfolio-language`), así el idioma se conserva al ir a `/home`.
 */
@Component({
  selector: 'app-language-switcher',
  imports: [TranslateModule],
  templateUrl: './language-switcher.component.html',
  styleUrl: './language-switcher.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LanguageSwitcherComponent {
  private readonly translate = inject(TranslateService);
  private readonly storage = inject(StorageService);

  protected readonly languages = SUPPORTED_LANGUAGES;
  protected readonly current = toSignal(this.translate.onLangChange.pipe(map((event) => resolveLanguage(event.lang))), {
    initialValue: resolveLanguage(this.translate.currentLang)
  });

  protected change(event: Event): void {
    const lang: SupportedLanguage = resolveLanguage((event.target as HTMLSelectElement).value);
    this.translate.use(lang);
    this.storage.saveData(LANGUAGE_STORAGE_KEY, lang);
  }
}
