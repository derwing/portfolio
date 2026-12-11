import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { MarkdownViewComponent } from './markdown-view.component';

describe('MarkdownViewComponent', () => {
  let fixture: ComponentFixture<MarkdownViewComponent>;
  const render = (text: string): HTMLElement => {
    fixture.componentRef.setInput('text', text);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MarkdownViewComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    fixture = TestBed.createComponent(MarkdownViewComponent);
  });

  it('pinta párrafos, negrita, cursiva y listas', () => {
    const el = render('Hola **fuerte** y *suave*\n\n- uno\n- dos');
    expect(el.querySelector('p strong')?.textContent).toBe('fuerte');
    expect(el.querySelector('p em')?.textContent).toBe('suave');
    expect(el.querySelectorAll('ul li').length).toBe(2);
  });

  it('abre enlaces https en pestaña nueva con rel seguro y aviso accesible', () => {
    const a = render('[web](https://example.com)').querySelector('a');
    expect(a?.getAttribute('href')).toBe('https://example.com');
    expect(a?.getAttribute('target')).toBe('_blank');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.querySelector('.sr-only')?.textContent).toContain('chat.a11y.new-tab');
  });

  it('no pinta como <a> un enlace javascript:', () => {
    const el = render('[x](javascript:alert(1))');
    expect(el.querySelector('a')).toBeNull();
  });

  it('no inserta HTML del texto', () => {
    const el = render('<img src=x onerror=alert(1)> <b>hi</b>');
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('b')).toBeNull();
  });
});
