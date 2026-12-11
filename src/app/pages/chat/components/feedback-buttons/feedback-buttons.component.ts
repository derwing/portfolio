import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import type { FeedbackVote } from '../../../../../shared/chat-contract';

@Component({
  selector: 'app-feedback-buttons',
  imports: [TranslateModule, ButtonModule],
  templateUrl: './feedback-buttons.component.html',
  styleUrl: './feedback-buttons.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FeedbackButtonsComponent {
  /** Voto registrado. Si el envío falla, el padre lo vuelve a `undefined` y los botones se habilitan. */
  readonly vote = input<FeedbackVote | undefined>(undefined);
  /** Envío en curso. */
  readonly pending = input(false);
  readonly voted = output<FeedbackVote>();

  protected readonly locked = computed(() => this.vote() !== undefined || this.pending());
}
