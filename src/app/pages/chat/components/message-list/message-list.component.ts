import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  untracked,
  input,
  output,
  TemplateRef,
  viewChild
} from '@angular/core';
import type { ChatMessage } from '../../models/chat-view.models';
import { MessageBubbleComponent } from '../message-bubble/message-bubble.component';

/** Distancia (px) al final a partir de la cual se deja de seguir el streaming. */
export const FOLLOW_THRESHOLD_PX = 80;

/** Separación vertical (px) entre elementos de la lista y margen superior de la pregunta. */
const SPACER_GAP_PX = 16;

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
  host: { '[style.--chat-list-inset]': 'inset()' },
  imports: [MessageBubbleComponent, NgTemplateOutlet],
  templateUrl: './message-list.component.html',
  styleUrl: './message-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MessageListComponent {
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  readonly messages = input.required<readonly ChatMessage[]>();
  readonly actionsTemplate = input<TemplateRef<MessageSlotContext>>();
  readonly feedbackTemplate = input<TemplateRef<MessageSlotContext>>();
  /** Altura (px) del composer fijo que tapa la parte inferior de la vista. */
  readonly bottomInset = input(0);
  readonly regenerate = output<void>();
  private readonly anchor = viewChild<ElementRef<HTMLElement>>('anchor');
  protected readonly inset = computed(() => `${this.bottomInset()}px`);
  protected readonly lastMessage = computed(() => this.messages().at(-1));
  protected readonly isStreaming = computed(() => this.lastMessage()?.status === 'streaming');
  /** Vacío mientras se recibe; al completarse contiene la respuesta entera. */
  protected readonly announcement = computed(() => {
    const last = this.lastMessage();
    return last?.role === 'model' && last.status === 'complete' ? last.text : '';
  });
  /** `true` mientras la vista debe seguir el final de la respuesta. */
  private following = true;
  private lastUserId: string | null = null;
  private touchY: number | null = null;
  private lastY = 0;
  /** `true` mientras un scroll suave iniciado por la lista sigue en curso. */
  private autoScrolling = false;
  private readonly spacer = viewChild<ElementRef<HTMLElement>>('spacer');

  constructor() {
    const win = this.document.defaultView;
    if (win) {
      const onScroll = (): void => this.onScroll();
      const onScrollEnd = (): void => {
        this.autoScrolling = false;
        this.lastY = this.scrollY();
      };
      const onPointerDown = (): void => {
        this.autoScrolling = false;
      };
      const onWheel = (e: WheelEvent): void => this.onUserUp(e.deltaY < 0);
      const onKey = (e: KeyboardEvent): void => this.onUserUp(['ArrowUp', 'PageUp', 'Home'].includes(e.key));
      const onTouchStart = (e: TouchEvent): void => {
        this.touchY = e.touches[0]?.clientY ?? null;
      };
      const onTouchMove = (e: TouchEvent): void => {
        const y = e.touches[0]?.clientY;
        if (y !== undefined && this.touchY !== null) {
          this.onUserUp(y > this.touchY);
        }
        this.touchY = y ?? null;
      };
      const passive = { passive: true } as const;
      win.addEventListener('scroll', onScroll, passive);
      win.addEventListener('scrollend', onScrollEnd, passive);
      win.addEventListener('pointerdown', onPointerDown, passive);
      win.addEventListener('wheel', onWheel, passive);
      win.addEventListener('keydown', onKey, passive);
      win.addEventListener('touchstart', onTouchStart, passive);
      win.addEventListener('touchmove', onTouchMove, passive);
      inject(DestroyRef).onDestroy(() => {
        win.removeEventListener('scroll', onScroll);
        win.removeEventListener('scrollend', onScrollEnd);
        win.removeEventListener('pointerdown', onPointerDown);
        win.removeEventListener('wheel', onWheel);
        win.removeEventListener('keydown', onKey);
        win.removeEventListener('touchstart', onTouchStart);
        win.removeEventListener('touchmove', onTouchMove);
      });
    }
    effect(() => {
      const messages = this.messages();
      untracked(() => afterNextRender(() => this.onMessages(messages), { injector: this.injector }));
    });
  }

  /**
   * Vuelve a seguir cuando el usuario regresa cerca del final. Deja de seguir si el scroll sube
   * (p. ej. arrastrando la barra) y no lo provocó la propia lista.
   */
  protected onScroll(): void {
    const y = this.scrollY();
    const distance = this.distanceToEnd();
    if (distance <= FOLLOW_THRESHOLD_PX) {
      this.following = true;
    } else if (y < this.lastY && !this.autoScrolling) {
      this.following = false;
    }
    this.lastY = y;
  }

  private scrollY(): number {
    return this.document.defaultView?.scrollY ?? 0;
  }

  /** Gesto del usuario hacia arriba (rueda, flechas, táctil): deja de seguir si ya no está cerca del final. */
  private onUserUp(up: boolean): void {
    this.autoScrolling = false;
    if (up && this.distanceToEnd() > FOLLOW_THRESHOLD_PX) {
      this.following = false;
    }
  }

  private onMessages(messages: readonly ChatMessage[]): void {
    const userIndex = messages.map((m) => m.role).lastIndexOf('user');
    const userId = userIndex >= 0 ? (messages[userIndex]?.id ?? null) : null;
    if (userId !== null && userId !== this.lastUserId) {
      this.lastUserId = userId;
      this.following = true;
      this.updateSpacer(userIndex);
      const bubble = this.host.nativeElement.querySelectorAll('app-message-bubble')[userIndex];
      this.scroll(bubble, 'start');
      return;
    }
    if (userId === null) {
      this.lastUserId = null;
    }
    this.updateSpacer(userIndex);
    if (this.following && this.distanceToEnd() > 0) {
      this.scroll(this.anchor()?.nativeElement, 'end');
    }
  }

  /**
   * Relleno bajo el ancla para que la última pregunta pueda llegar al inicio de la vista
   * mientras la respuesta aún es corta. Se encoge a medida que la respuesta crece.
   */
  private updateSpacer(userIndex: number): void {
    const spacer = this.spacer()?.nativeElement;
    const win = this.document.defaultView;
    const anchor = this.anchor()?.nativeElement;
    const bubble = this.host.nativeElement.querySelectorAll('app-message-bubble')[userIndex];
    if (!spacer || !win || !anchor || !bubble) {
      return;
    }
    const tail = anchor.getBoundingClientRect().top - bubble.getBoundingClientRect().top;
    const height = Number.isFinite(tail)
      ? Math.max(0, win.innerHeight - this.bottomInset() - tail - 2 * SPACER_GAP_PX)
      : 0;
    spacer.style.height = `${height}px`;
  }

  /** Píxeles que el ancla final queda por debajo de la zona visible (por encima del composer). */
  private distanceToEnd(): number {
    const el = this.anchor()?.nativeElement;
    const win = this.document.defaultView;
    if (!el || !win) {
      return 0;
    }
    return el.getBoundingClientRect().bottom - (win.innerHeight - this.bottomInset());
  }

  private scroll(el: Element | undefined, block: ScrollLogicalPosition): void {
    if (!el || typeof el.scrollIntoView !== 'function') {
      return;
    }
    const reduced = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.autoScrolling = !reduced;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block });
  }
}
