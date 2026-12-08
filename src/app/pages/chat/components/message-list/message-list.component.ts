import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  TemplateRef,
  viewChild
} from '@angular/core';
import type { ChatMessage } from '../../models/chat-view.models';
import { MessageBubbleComponent } from '../message-bubble/message-bubble.component';

export interface MessageSlotContext {
  $implicit: ChatMessage;
}

/**
 * Lista de mensajes. La región `role="log"` no anuncia nada (`aria-live="off"`);
 * un nodo `aria-live="polite"` aparte recibe la respuesta completa una sola vez.
 * `actionsTemplate` y `feedbackTemplate` (opcionales) se renderizan dentro de cada burbuja
 * del modelo con el mensaje como contexto implícito; ChatPage los conecta.
 */
@Component({
  selector: 'app-message-list',
  imports: [MessageBubbleComponent, NgTemplateOutlet],
  templateUrl: './message-list.component.html',
  styleUrl: './message-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MessageListComponent {
  private readonly document = inject(DOCUMENT);

  readonly messages = input.required<readonly ChatMessage[]>();
  readonly actionsTemplate = input<TemplateRef<MessageSlotContext>>();
  readonly feedbackTemplate = input<TemplateRef<MessageSlotContext>>();
  readonly regenerate = output<void>();

  private readonly anchor = viewChild<ElementRef<HTMLElement>>('anchor');

  protected readonly lastMessage = computed(() => this.messages().at(-1));
  protected readonly isStreaming = computed(() => this.lastMessage()?.status === 'streaming');

  /** Vacío mientras se recibe; al completarse contiene la respuesta entera. */
  protected readonly announcement = computed(() => {
    const last = this.lastMessage();
    return last?.role === 'model' && last.status === 'complete' ? last.text : '';
  });

  constructor() {
    effect(() => {
      this.messages();
      this.scrollToEnd();
    });
  }

  private scrollToEnd(): void {
    const el = this.anchor()?.nativeElement;
    if (!el || typeof el.scrollIntoView !== 'function') {
      return;
    }
    const reduced = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' });
  }
}
