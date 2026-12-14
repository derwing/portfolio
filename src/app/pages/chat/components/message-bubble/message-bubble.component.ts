import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { ChatMessage } from '../../models/chat-view.models';
import { CopyButtonComponent } from '../copy-button/copy-button.component';
import { MarkdownViewComponent } from '../markdown-view/markdown-view.component';

/**
 * Burbuja de un mensaje. El texto del usuario es texto plano; el del modelo, Markdown.
 * `<ng-content select="[bubbleActions]">` aloja las tarjetas de acción y
 * `<ng-content select="[bubbleFeedback]">` el feedback (los conecta ChatPage).
 */
@Component({
  selector: 'app-message-bubble',
  imports: [MarkdownViewComponent, CopyButtonComponent, TranslatePipe],
  templateUrl: './message-bubble.component.html',
  styleUrl: './message-bubble.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MessageBubbleComponent {
  readonly message = input.required<ChatMessage>();
  readonly isLast = input(false);
  readonly regenerate = output<void>();

  protected readonly isUser = computed(() => this.message().role === 'user');
  protected readonly isThinking = computed(() => this.message().status === 'streaming' && this.message().text === '');
  protected readonly canCopy = computed(() => this.message().status !== 'streaming' && this.message().text !== '');
  protected readonly canRegenerate = computed(
    () => this.isLast() && !this.isUser() && this.message().status !== 'streaming'
  );
}
