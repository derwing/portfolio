import { Inject, Injectable, DOCUMENT } from '@angular/core';
import { StorageService } from './storage.service';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  darkMode = false;
  adBlocker = false;
  responsiveOptions = [
    {
      breakpoint: '1024px',
      numVisible: 3,
      numScroll: 3
    },
    {
      breakpoint: '768px',
      numVisible: 2,
      numScroll: 2
    },
    {
      breakpoint: '560px',
      numVisible: 1,
      numScroll: 1
    }
  ];

  constructor(
    @Inject(DOCUMENT) private document: Document,
    private storageService: StorageService
  ) {}

  switchTheme(theme: string, darkModeStatus: boolean) {
    this.darkMode = darkModeStatus;

    const themeLink = this.document.getElementById('app-theme') as HTMLLinkElement;

    if (themeLink) {
      themeLink.href = theme + '.css';
    }
  }
  /** Alterna claro/oscuro: hoja del tema PrimeNG, clase `dark-mode` en `#body` y preferencia guardada. */
  toggleDarkMode(): boolean {
    const dark = !this.darkMode;
    const theme = dark ? 'lara-dark' : 'lara-light';
    this.switchTheme(theme, dark);
    this.document.getElementById('body')?.classList.toggle('dark-mode', dark);
    this.storageService.saveData('themeMode', theme);
    return dark;
  }
}
