import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import type { ChatMessage } from '../../models/chat-view.models';
import { MessageBubbleComponent } from './message-bubble.component';

const msg = (over: Partial<ChatMessage>): ChatMessage => ({
  id: '1',
  role: 'model',
  text: 'Hola',
  status: 'complete',
  actions: [],
  ...over
});

describe('MessageBubbleComponent', () => {
  let fixture: ComponentFixture<MessageBubbleComponent>;
  const render = (message: ChatMessage, isLast = false): HTMLElement => {
    fixture.componentRef.setInput('message', message);
    fixture.componentRef.setInput('isLast', isLast);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MessageBubbleComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    fixture = TestBed.createComponent(MessageBubbleComponent);
  });

  it('muestra el texto del usuario como texto plano, sin Markdown', () => {
    const el = render(msg({ role: 'user', text: '**x** <b>y</b>' }));
    expect(el.querySelector('app-markdown-view')).toBeNull();
    expect(el.querySelector('.plain')?.textContent).toBe('**x** <b>y</b>');
    expect(el.querySelector('b')).toBeNull();
  });

  it('muestra la respuesta del modelo como Markdown', () => {
    const el = render(msg({ text: 'a **b**' }));
    expect(el.querySelector('app-markdown-view strong')?.textContent).toBe('b');
  });

  it('muestra chat.thinking mientras no llega texto', () => {
    const el = render(msg({ text: '', status: 'streaming' }));
    expect(el.querySelector('.thinking')?.textContent).toContain('chat.thinking');
  });

  it('ofrece regenerar solo en la última respuesta completada y emite el evento', () => {
    const el = render(msg({}), true);
    const button = el.querySelector('button');
    expect(button).not.toBeNull();
    let emitted = 0;
    fixture.componentInstance.regenerate.subscribe(() => emitted++);
    button?.click();
    expect(emitted).toBe(1);

    expect(render(msg({}), false).querySelector('button')).toBeNull();
    expect(render(msg({ status: 'streaming', text: 'x' }), true).querySelector('button')).toBeNull();
  });
});
