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

  it('hace scroll al último mensaje', () => {
    const el = render([msg('1')]);
    const anchor = el.querySelector('.anchor') as HTMLElement;
    const spy = spyOn(anchor, 'scrollIntoView');
    fixture.componentRef.setInput('messages', [msg('1'), msg('2')]);
    fixture.detectChanges();
    expect(spy).toHaveBeenCalled();
  });
});
