import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ChatStatus } from '../../../../shared/chat-contract';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../testing/testing-providers';
import type { ChatMessage } from '../models/chat-view.models';
import { ChatAvailabilityService } from '../services/chat-availability.service';
import { ChatService } from '../services/chat.service';
import { ChatPageComponent } from './chat-page.component';

describe('ChatPageComponent', () => {
  let fixture: ComponentFixture<ChatPageComponent>;
  let el: HTMLElement;
  const messages = signal<readonly ChatMessage[]>([]);
  const status = signal<ChatStatus | null>(null);
  const chatMock = {
    messages,
    phase: signal('idle'),
    error: signal(null),
    remaining: signal<number | null>(null),
    hasStarted: () => messages().length > 0,
    send: jasmine.createSpy('send').and.callFake((text: string) => {
      messages.set([{ id: 'm1', role: 'user', text, status: 'complete', actions: [] }]);
      return Promise.resolve();
    }),
    stop: jasmine.createSpy('stop'),
    regenerate: jasmine.createSpy('regenerate'),
    reset: jasmine.createSpy('reset').and.callFake(() => messages.set([])),
    vote: jasmine.createSpy('vote')
  };

  beforeEach(async () => {
    messages.set([]);
    status.set(null);
    await TestBed.configureTestingModule({
      imports: [ChatPageComponent, ...TESTING_IMPORTS],
      providers: [
        ...TESTING_PROVIDERS,
        { provide: ChatService, useValue: chatMock },
        { provide: ChatAvailabilityService, useValue: { status, check: () => Promise.resolve(null) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ChatPageComponent);
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });

  it('tiene un solo h1, header, footer y enlace a /home', () => {
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('header')).not.toBeNull();
    expect(el.querySelector('footer')).not.toBeNull();
    expect(el.querySelector('main')).toBeNull();
    expect(el.querySelector('header a[href="/home"]')).not.toBeNull();
    expect(el.querySelector('header img')).toBeNull();
  });

  it('oculta el estado inicial tras enviar un mensaje', () => {
    expect(el.querySelector('app-typewriter-text')).not.toBeNull();
    expect(el.querySelector('app-how-it-works-card')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('app-suggestion-chips button')?.click();
    fixture.detectChanges();
    expect(chatMock.send).toHaveBeenCalled();
    expect(el.querySelector('app-typewriter-text')).toBeNull();
    expect(el.querySelector('app-how-it-works-card')).toBeNull();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('app-message-list')).not.toBeNull();
  });

  it('muestra el chat deshabilitado con enlace a /home', () => {
    status.set({ enabled: false, capReached: false });
    fixture.detectChanges();
    expect(el.querySelector('app-chat-input')).toBeNull();
    expect(el.querySelector('.chat-page__cta[href="/home"]')).not.toBeNull();
  });
});
