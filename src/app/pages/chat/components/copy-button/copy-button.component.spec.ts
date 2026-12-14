import { ComponentFixture, TestBed, fakeAsync, flush, flushMicrotasks, tick } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { CopyButtonComponent } from './copy-button.component';
describe('CopyButtonComponent', () => {
  let fixture: ComponentFixture<CopyButtonComponent>;
  let writeText: jasmine.Spy;
  beforeEach(() => {
    writeText = jasmine.createSpy('writeText').and.returnValue(Promise.resolve());
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);
    TestBed.configureTestingModule({
      imports: [CopyButtonComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    fixture = TestBed.createComponent(CopyButtonComponent);
    fixture.componentRef.setInput('text', 'Hola mundo');
    fixture.detectChanges();
  });
  it('copia el texto y muestra Copiado durante un instante', fakeAsync(() => {
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('button')?.click();
    flushMicrotasks();
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledOnceWith('Hola mundo');
    expect(el.querySelector('.pi-check')).not.toBeNull();
    expect(el.querySelector('[aria-live="polite"]')?.textContent).toContain('chat.actions.copied');
    tick(2000);
    fixture.detectChanges();
    expect(el.querySelector('.pi-check')).toBeNull();
  }));
  it('no falla si el portapapeles rechaza', fakeAsync(() => {
    writeText.and.returnValue(Promise.reject(new Error('denied')));
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('button')?.click();
    flush();
    fixture.detectChanges();
    expect(el.querySelector('.pi-check')).toBeNull();
  }));
});
