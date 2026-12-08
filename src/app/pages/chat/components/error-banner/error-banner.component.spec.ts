import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import type { ChatErrorView } from '../../models/chat-view.models';
import { ErrorBannerComponent } from './error-banner.component';

describe('ErrorBannerComponent', () => {
  let fixture: ComponentFixture<ErrorBannerComponent>;
  let el: HTMLElement;

  function show(error: ChatErrorView): void {
    fixture.componentRef.setInput('error', error);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ErrorBannerComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    }).compileComponents();
    fixture = TestBed.createComponent(ErrorBannerComponent);
    el = fixture.nativeElement as HTMLElement;
  });

  it('muestra enlace a /home y reintentar en error de red', () => {
    show({ kind: 'network', showClassicLink: true });
    expect(el.textContent).toContain('chat.errors.network');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/home');
    const retry = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retry);
    (el.querySelector('button') as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalled();
  });

  it('ofrece regenerar si la respuesta se interrumpe', () => {
    show({ kind: 'interrupted', showClassicLink: false });
    expect(el.querySelector('a')).toBeNull();
    expect(el.querySelector('button')?.textContent).toContain('chat.actions.regenerate');
  });

  it('usa la clave con espera en rate-limit y no muestra botón en bloqueado', () => {
    show({ kind: 'rate-limit', retryAfterSeconds: 30, showClassicLink: false });
    expect(el.textContent).toContain('chat.errors.rate-limit-wait');
    show({ kind: 'blocked', showClassicLink: false });
    expect(el.querySelector('button')).toBeNull();
  });
});
