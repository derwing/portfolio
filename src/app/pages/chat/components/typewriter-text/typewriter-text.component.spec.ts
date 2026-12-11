import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { TypewriterTextComponent } from './typewriter-text.component';

describe('TypewriterTextComponent', () => {
  let fixture: ComponentFixture<TypewriterTextComponent>;

  function create(text: string, reduced: boolean): void {
    spyOn(window, 'matchMedia').and.returnValue({ matches: reduced } as MediaQueryList);
    TestBed.configureTestingModule({
      imports: [TypewriterTextComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    fixture = TestBed.createComponent(TypewriterTextComponent);
    fixture.componentRef.setInput('text', text);
    fixture.detectChanges();
  }

  const visible = (): string => fixture.nativeElement.querySelector('.typewriter__visible').textContent.trim();

  it('con reduced motion muestra el texto completo sin animación', () => {
    create('Hola mundo', true);
    expect(visible()).toBe('Hola mundo');
  });

  it('expone el texto completo a lectores de pantalla y oculta la capa animada', () => {
    create('Hola mundo', false);
    expect(fixture.nativeElement.querySelector('p.sr-only').textContent).toBe('Hola mundo');
    expect(fixture.nativeElement.querySelector('.typewriter').getAttribute('aria-hidden')).toBe('true');
  });

  it('escribe progresivamente y se reinicia al cambiar el texto', fakeAsync(() => {
    create('abcd', false);
    expect(visible()).toBe('');
    tick(18 * 2);
    fixture.detectChanges();
    expect(visible()).toBe('ab');
    fixture.componentRef.setInput('text', 'xyz');
    fixture.detectChanges();
    tick(18);
    fixture.detectChanges();
    expect(visible()).toBe('x');
    tick(18 * 10);
    fixture.detectChanges();
    expect(visible()).toBe('xyz');
    fixture.destroy();
  }));
});
