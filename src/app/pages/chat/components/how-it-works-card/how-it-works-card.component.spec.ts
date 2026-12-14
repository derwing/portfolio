import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { HowItWorksCardComponent } from './how-it-works-card.component';
describe('HowItWorksCardComponent', () => {
  let fixture: ComponentFixture<HowItWorksCardComponent>;
  let el: HTMLElement;
  let navigate: jasmine.Spy;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HowItWorksCardComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.returnValue(Promise.resolve(true));
    fixture = TestBed.createComponent(HowItWorksCardComponent);
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });
  it('enlaza a /how-it-works con un único enlace enfocable', () => {
    const links = el.querySelectorAll('a');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/how-it-works');
    expect(el.querySelectorAll('button').length).toBe(0);
  });
  it('lista los cuatro pasos y oculta las flechas a lectores de pantalla', () => {
    expect(el.querySelectorAll('ol li').length).toBe(4);
    el.querySelectorAll('.how__arrow').forEach((arrow) => expect(arrow.getAttribute('aria-hidden')).toBe('true'));
  });
  it('navega al hacer clic en la tarjeta, pero no duplica al hacer clic en el enlace', () => {
    el.querySelector<HTMLElement>('.how__body')?.click();
    expect(navigate).toHaveBeenCalledOnceWith('/how-it-works');
    navigate.calls.reset();
    el.querySelector<HTMLElement>('a')?.click();
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
