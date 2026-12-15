import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import type { ChatMessage } from '../../models/chat-view.models';
import { MessageListComponent } from './message-list.component';

const msg = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  role: 'model',
  text: `texto ${id}`,
  status: 'complete',
  actions: [],
  ...over
});

describe('MessageListComponent', () => {
  let fixture: ComponentFixture<MessageListComponent>;
  const render = (messages: ChatMessage[]): HTMLElement => {
    fixture.componentRef.setInput('messages', messages);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MessageListComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    fixture = TestBed.createComponent(MessageListComponent);
  });

  it('expone role=log con aria-live=off y un nodo polite aparte', () => {
    const el = render([msg('1', { role: 'user' })]);
    const log = el.querySelector('[role="log"]');
    expect(log?.getAttribute('aria-live')).toBe('off');
    expect(el.querySelector('.sr-only[aria-live="polite"]')).not.toBeNull();
  });

  it('no anuncia durante el streaming y anuncia la respuesta completa al terminar', () => {
    const polite = (el: HTMLElement): string =>
      el.querySelector('.sr-only[aria-live="polite"]')?.textContent?.trim() ?? '';
    expect(polite(render([msg('1', { status: 'streaming', text: 'par' })]))).toBe('');
    expect(polite(render([msg('1', { text: 'respuesta final' })]))).toBe('respuesta final');
  });

  it('solo la última respuesta tiene botón regenerar y reemite el evento', () => {
    const el = render([msg('1'), msg('2')]);
    const buttons = el.querySelectorAll('.bubble-regenerate');
    expect(buttons.length).toBe(1);
    let emitted = 0;
    fixture.componentInstance.regenerate.subscribe(() => emitted++);
    (buttons[0] as HTMLElement).click();
    expect(emitted).toBe(1);
  });

  const user = (id: string): ChatMessage => msg(id, { role: 'user' });
  const bubbles = (el: HTMLElement): HTMLElement[] => Array.from(el.querySelectorAll('app-message-bubble'));
  const setDistance = (el: HTMLElement, distance: number): void => {
    const anchor = el.querySelector('.anchor') as HTMLElement;
    const bottom = window.innerHeight - fixture.componentInstance.bottomInset() + distance;
    const rect = { bottom } as DOMRect;
    const existing = anchor.getBoundingClientRect as jasmine.Spy;
    if (existing.and) {
      existing.and.returnValue(rect);
    } else {
      spyOn(anchor, 'getBoundingClientRect').and.returnValue(rect);
    }
  };

  describe('scroll', () => {
    const userScroll = (): void => {
      (fixture.componentInstance as unknown as { onScroll(): void }).onScroll();
    };
    const wheelUp = (): void => {
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
    };

    it('al enviar una pregunta sube ese mensaje del usuario al inicio de la vista', () => {
      const el = render([msg('0')]);
      const proto = Element.prototype;
      const spy = spyOn(proto, 'scrollIntoView');
      render([msg('0'), user('1'), msg('2', { status: 'streaming', text: '' })]);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.calls.mostRecent().object).toBe(bubbles(el)[1]);
      expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ block: 'start' }));
    });

    it('sigue el final durante el streaming si el usuario estaba cerca del fondo', () => {
      const el = render([user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      setDistance(el, 300);
      wheelUp();
      setDistance(el, 40);
      userScroll();
      setDistance(el, 200);
      render([user('1'), msg('2', { status: 'streaming', text: 'ab' })]);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.calls.mostRecent().object).toBe(el.querySelector('.anchor') as Element);
      expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ block: 'end' }));
    });

    it('no sigue el streaming si el usuario subió a releer', () => {
      const el = render([user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      setDistance(el, 500);
      wheelUp();
      render([user('1'), msg('2', { status: 'streaming', text: 'ab' })]);
      expect(spy).not.toHaveBeenCalled();
    });

    it('permite subir a releer entre chunks sucesivos sin que el siguiente chunk lo devuelva al final', () => {
      const el = render([user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      setDistance(el, 200);
      render([user('1'), msg('2', { status: 'streaming', text: 'ab' })]);
      render([user('1'), msg('2', { status: 'streaming', text: 'abc' })]);
      expect(spy).toHaveBeenCalledTimes(2);
      setDistance(el, 600);
      wheelUp();
      userScroll();
      render([user('1'), msg('2', { status: 'streaming', text: 'abcd' })]);
      render([user('1'), msg('2', { status: 'streaming', text: 'abcde' })]);
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('deja de seguir si el scroll sube sin rueda ni teclado (barra de scroll)', () => {
      const el = render([user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      const y = spyOnProperty(window, 'scrollY', 'get');
      window.dispatchEvent(new Event('scrollend'));
      setDistance(el, 300);
      y.and.returnValue(500);
      userScroll();
      y.and.returnValue(300);
      userScroll();
      render([user('1'), msg('2', { status: 'streaming', text: 'ab' })]);
      expect(spy).not.toHaveBeenCalled();
    });

    it('no confunde con el usuario el scroll hacia arriba que hace la propia lista', () => {
      spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
      const el = render([msg('0')]);
      spyOn(Element.prototype, 'scrollIntoView');
      const y = spyOnProperty(window, 'scrollY', 'get').and.returnValue(800);
      userScroll();
      render([msg('0'), user('1'), msg('2', { status: 'streaming', text: '' })]);
      setDistance(el, 300);
      y.and.returnValue(200);
      userScroll();
      render([msg('0'), user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(2);
    });

    it('añade un espaciador inferior para que la pregunta pueda quedar arriba y lo reduce al crecer la respuesta', () => {
      const el = render([user('1'), msg('2', { status: 'streaming', text: '' })]);
      spyOn(Element.prototype, 'scrollIntoView');
      render([user('0'), msg('1', { status: 'streaming', text: '' })]);
      const spacer = el.querySelector('.spacer') as HTMLElement;
      const empty = parseFloat(spacer.style.height);
      expect(empty).toBeGreaterThan(0);
      render([user('0'), msg('1', { status: 'streaming', text: 'línea\n\n'.repeat(200) })]);
      expect(parseFloat(spacer.style.height)).toBeLessThan(empty);
    });

    it('vuelve a seguir cuando el usuario regresa cerca del fondo', () => {
      const el = render([user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      setDistance(el, 600);
      wheelUp();
      setDistance(el, 30);
      userScroll();
      setDistance(el, 200);
      render([user('1'), msg('2', { status: 'streaming', text: 'ab' })]);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('vuelve a seguir al enviar una nueva pregunta aunque estuviera arriba', () => {
      const el = render([user('1'), msg('2')]);
      setDistance(el, 500);
      wheelUp();
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      render([user('1'), msg('2'), user('3'), msg('4', { status: 'streaming', text: '' })]);
      expect(spy).toHaveBeenCalledTimes(1);
      render([user('1'), msg('2'), user('3'), msg('4', { status: 'streaming', text: 'x' })]);
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy.calls.mostRecent().object).toBe(el.querySelector('.anchor') as Element);
    });

    it('ignora los eventos de scroll provocados por la propia lista', () => {
      const el = render([msg('0')]);
      spyOn(Element.prototype, 'scrollIntoView');
      render([msg('0'), user('1')]);
      setDistance(el, 500);
      (fixture.componentInstance as unknown as { onScroll(): void }).onScroll();
      const spy = Element.prototype.scrollIntoView as jasmine.Spy;
      render([msg('0'), user('1'), msg('2', { status: 'streaming', text: 'a' })]);
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('usa scroll instantáneo con prefers-reduced-motion', () => {
      spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
      render([msg('0')]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      render([msg('0'), user('1')]);
      expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ behavior: 'auto' }));
    });

    it('usa scroll suave sin prefers-reduced-motion', () => {
      spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
      render([msg('0')]);
      const spy = spyOn(Element.prototype, 'scrollIntoView');
      render([msg('0'), user('1')]);
      expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ behavior: 'smooth' }));
    });

    it('reserva como espacio inferior la altura del composer', () => {
      const el = render([msg('0')]);
      fixture.componentRef.setInput('bottomInset', 120);
      fixture.detectChanges();
      expect(el.style.getPropertyValue('--chat-list-inset')).toBe('120px');
    });
  });
});
