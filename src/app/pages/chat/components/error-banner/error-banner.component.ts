import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import type { ChatErrorKind, ChatErrorView } from '../../models/chat-view.models';
import { errorI18nKey } from '../../utils/error-mapper';

const REGENERATE_KINDS: ReadonlySet<ChatErrorKind> = new Set<ChatErrorKind>(['interrupted', 'upstream']);
const RETRY_KINDS: ReadonlySet<ChatErrorKind> = new Set<ChatErrorKind>(['network', 'unavailable', 'rate-limit']);

@Component({
  selector: 'app-error-banner',
  imports: [TranslateModule, ButtonModule, RouterLink],
  templateUrl: './error-banner.component.html',
  styleUrl: './error-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ErrorBannerComponent {
  readonly error = input.required<ChatErrorView>();
  readonly retry = output<void>();

  protected readonly messageKey = computed(() => errorI18nKey(this.error()));
  protected readonly params = computed(() => ({ seconds: this.error().retryAfterSeconds ?? 0 }));
  /** `regenerate` para respuestas cortadas o fallidas, `retry` para fallos de red o servicio, ninguno en el resto. */
  protected readonly action = computed<'regenerate' | 'retry' | null>(() => {
    const kind = this.error().kind;
    if (REGENERATE_KINDS.has(kind)) {
      return 'regenerate';
    }
    return RETRY_KINDS.has(kind) ? 'retry' : null;
  });
}
