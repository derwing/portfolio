import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should store the dark mode flag when switching theme', () => {
    service.switchTheme('lara-dark', true);
    expect(service.darkMode).toBeTrue();
    service.switchTheme('lara-light', false);
    expect(service.darkMode).toBeFalse();
  });
  it('toggleDarkMode alterna la clase dark-mode y guarda themeMode', () => {
    const body = document.createElement('div');
    body.id = 'body';
    document.body.appendChild(body);
    service.switchTheme('lara-light', false);
    expect(service.toggleDarkMode()).toBeTrue();
    expect(body.classList.contains('dark-mode')).toBeTrue();
    expect(localStorage.getItem('themeMode')).toBe('lara-dark');
    expect(service.toggleDarkMode()).toBeFalse();
    expect(body.classList.contains('dark-mode')).toBeFalse();
    expect(localStorage.getItem('themeMode')).toBe('lara-light');
    body.remove();
  });
});
