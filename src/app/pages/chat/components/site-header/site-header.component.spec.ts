import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { ThemeService } from '../../../../services/theme.service';
import { SiteHeaderComponent } from './site-header.component';
describe('SiteHeaderComponent', () => {
  let fixture: ComponentFixture<SiteHeaderComponent>;
  let el: HTMLElement;
  let body: HTMLElement;
  beforeEach(() => {
    body = document.createElement('div');
    body.id = 'body';
    document.body.appendChild(body);
    TestBed.configureTestingModule({
      imports: [SiteHeaderComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    TestBed.inject(ThemeService).switchTheme('lara-light', false);
    fixture = TestBed.createComponent(SiteHeaderComponent);
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });
  afterEach(() => {
    body.remove();
    localStorage.removeItem('themeMode');
  });
  it('muestra identidad, enlace al sitio clásico y selector de idioma, sin h1 ni avatar', () => {
    expect(el.querySelector('.site-header__name')).not.toBeNull();
    expect(el.querySelector('.site-header__stack')).not.toBeNull();
    expect(el.querySelector('a[href="/home"]')).not.toBeNull();
    expect(el.querySelector('app-language-switcher')).not.toBeNull();
    expect(el.querySelector('h1')).toBeNull();
    expect(el.querySelector('img')).toBeNull();
  });
  it('el botón de tema alterna .dark-mode, aria-pressed y guarda themeMode', () => {
    const button = el.querySelector<HTMLButtonElement>('.site-header__icon-button') as HTMLButtonElement;
    expect(button.getAttribute('aria-pressed')).toBe('false');
    button.click();
    fixture.detectChanges();
    expect(body.classList.contains('dark-mode')).toBeTrue();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('themeMode')).toBe('lara-dark');
    button.click();
    fixture.detectChanges();
    expect(body.classList.contains('dark-mode')).toBeFalse();
    expect(localStorage.getItem('themeMode')).toBe('lara-light');
  });
  it('con identity=false oculta el nombre', () => {
    fixture.componentRef.setInput('identity', false);
    fixture.detectChanges();
    expect(el.querySelector('.site-header__name')).toBeNull();
  });
});
