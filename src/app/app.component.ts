import { StorageService } from './services/storage.service';
import { ThemeService } from './services/theme.service';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

// Translations
import { TranslateService } from '@ngx-translate/core';
import { PrimeNG } from 'primeng/config';
import { LANGUAGE_STORAGE_KEY, resolveLanguage } from './services/language';
import { SeoService } from './services/seo.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: false
})
export class AppComponent {
  title = 'portfolio';
  theme = 'lara-light';
  darkModeStatus = false;

  private readonly router = inject(Router);
  /** true cuando la ruta activa declara `data.hideNavbar` (p. ej. el chat en `/`). */
  readonly hideNavbar = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.routeHidesNavbar(this.router.routerState.snapshot.root))
    ),
    { initialValue: false }
  );

  constructor(
    private translate: TranslateService,
    private primengConfig: PrimeNG,
    private themeService: ThemeService,
    private storageService: StorageService,
    private seoService: SeoService
  ) {
    this.seoService.init();
    this.setAppLanguage();
    this.setTheme();
  }

  private routeHidesNavbar(route: ActivatedRouteSnapshot): boolean {
    let current: ActivatedRouteSnapshot | null = route;
    while (current) {
      if (current.data['hideNavbar'] === true) {
        return true;
      }
      current = current.firstChild;
    }
    return false;
  }

  setAppLanguage() {
    this.primengConfig.ripple.set(true);

    const lang = resolveLanguage(this.storageService.getData(LANGUAGE_STORAGE_KEY), this.translate.getBrowserLang());
    this.translate.setDefaultLang('en');
    this.translate.use(lang);
  }
  focusMain(event: Event) {
    event.preventDefault();
    document.getElementById('main')?.focus();
  }
  setTheme() {
    const storageTheme = this.storageService.getData('themeMode');
    if (storageTheme === 'lara-dark') {
      const element = document.getElementById('body') as HTMLElement;
      element.classList.add('dark-mode');
      this.darkModeStatus = true;
      this.themeService.switchTheme(storageTheme, this.darkModeStatus);
    } else {
      const element = document.getElementById('body') as HTMLElement;
      element.classList.remove('dark-mode');
      this.darkModeStatus = false;
      this.themeService.switchTheme(this.theme, this.darkModeStatus);
    }

    this.detectAdBlocker();
  }

  async detectAdBlocker() {
    const adBlocker = await this.checkAdBlocker();
    if (adBlocker) {
      this.themeService.adBlocker = true;
    }
  }

  async checkAdBlocker() {
    let blocker;
    async function tryRequest() {
      try {
        return fetch(
          new Request('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', {
            method: 'HEAD',
            mode: 'no-cors'
          })
        )
          .then(function () {
            blocker = false;
            return blocker;
          })
          .catch(function () {
            blocker = true;
            return blocker;
          });
      } catch {
        blocker = true;
        return blocker;
      }
    }
    return blocker !== undefined ? blocker : await tryRequest();
  }
}
