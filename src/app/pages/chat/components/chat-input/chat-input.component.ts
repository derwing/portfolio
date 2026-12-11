import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { CHAT_LIMITS } from '../../../../../shared/chat-contract';
import { canSend } from '../../utils/request-builder';

@Component({
  selector: 'app-chat-input',
  imports: [TranslateModule, ButtonModule, TextareaModule],
  templateUrl: './chat-input.component.html',
  styleUrl: './chat-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatInputComponent {
  /** Hay una respuesta en curso: se muestra "detener" en lugar de "enviar". */
  readonly busy = input(false);
  readonly send = output<string>();
  readonly stop = output<void>();

  protected readonly maxLength = CHAT_LIMITS.maxTextLength;
  protected readonly text = signal('');
  protected readonly remaining = computed(() => this.maxLength - this.text().length);
  protected readonly sendable = computed(() => canSend(this.text()));
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLTextAreaElement).value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) {
      return;
    }
    event.preventDefault();
    this.submit();
  }

  protected submit(): void {
    if (this.busy() || !this.sendable()) {
      return;
    }
    const value = this.text().trim();
    this.send.emit(value);
    this.text.set('');
    const el = this.field().nativeElement;
    el.value = '';
    el.focus();
  }
}
