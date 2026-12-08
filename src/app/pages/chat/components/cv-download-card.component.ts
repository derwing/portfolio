import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import type { CvActionArgs } from '../../../../shared/chat-contract';
import { sanitizeLinkHref } from '../utils/link-sanitizer';

@Component({
  selector: 'app-cv-download-card',
  imports: [TranslateModule],
  templateUrl: './cv-download-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CvDownloadCardComponent {
  readonly args = input.required<CvActionArgs>();
  protected readonly href = computed(() => sanitizeLinkHref(this.args().url));
}
