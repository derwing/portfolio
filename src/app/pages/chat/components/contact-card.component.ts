import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import type { ContactActionArgs } from '../../../../shared/chat-contract';
import { sanitizeLinkHref } from '../utils/link-sanitizer';

@Component({
  selector: 'app-contact-card',
  imports: [TranslateModule],
  templateUrl: './contact-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ContactCardComponent {
  readonly args = input.required<ContactActionArgs>();

  protected readonly email = computed(() => this.safeMailto(this.args().email));
  protected readonly linkedin = computed(() => sanitizeLinkHref(this.args().linkedin));
  protected readonly github = computed(() => sanitizeLinkHref(this.args().github));

  private safeMailto(href: string): string | null {
    const safe = sanitizeLinkHref(href);
    return safe?.startsWith('mailto:') ? safe : null;
  }
}
