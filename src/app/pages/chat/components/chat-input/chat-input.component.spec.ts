import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { ChatInputComponent } from './chat-input.component';

describe('ChatInputComponent', () => {
  let fixture: ComponentFixture<ChatInputComponent>;
  let sent: string[];
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatInputComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    }).compileComponents();
    fixture = TestBed.createComponent(ChatInputComponent);
    sent = [];
    fixture.componentInstance.send.subscribe((t) => sent.push(t));
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });

  function type(value: string): HTMLTextAreaElement {
    const ta = el.querySelector('textarea') as HTMLTextAreaElement;
    ta.value = value;
    ta.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    return ta;
  }

  function enter(ta: HTMLTextAreaElement, shiftKey: boolean): KeyboardEvent {
    const ev = new KeyboardEvent('keydown', { key: 'Enter', shiftKey, cancelable: true });
    ta.dispatchEvent(ev);
    fixture.detectChanges();
    return ev;
  }

  it('Enter envía, limpia y conserva el foco', () => {
    document.body.appendChild(el);
    const ta = type(' hola ');
    enter(ta, false);
    expect(sent).toEqual(['hola']);
    expect(ta.value).toBe('');
    expect(document.activeElement).toBe(ta);
    el.remove();
  });

  it('Shift+Enter no envía', () => {
    const ta = type('hola');
    expect(enter(ta, true).defaultPrevented).toBeFalse();
    expect(sent).toEqual([]);
  });

  it('no envía texto vacío ni de más de 500 caracteres', () => {
    enter(type('   '), false);
    enter(type('a'.repeat(501)), false);
    expect(sent).toEqual([]);
  });

  it('muestra detener con aria-label cuando está ocupado', () => {
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    const stop = jasmine.createSpy('stop');
    fixture.componentInstance.stop.subscribe(stop);
    const btn = el.querySelector('button[aria-label="chat.input.stop"]') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    btn.click();
    expect(stop).toHaveBeenCalled();
  });
});
