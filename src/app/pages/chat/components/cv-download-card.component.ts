import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import type { CvActionArgs } from '../../../../shared/chat-contract';
import { sanitizeInternalPath, sanitizeLinkHref } from '../utils/link-sanitizer';

@Component({
  selector: 'app-cv-download-card',
  imports: [TranslateModule],
  templateUrl: './cv-download-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CvDownloadCardComponent {
  readonly args = input.required<CvActionArgs>();
  /** El CV es una ruta interna (`/assets/cv/CV.pdf`); se acepta también una URL https. */
  protected readonly href = computed(() => sanitizeInternalPath(this.args().url) ?? sanitizeLinkHref(this.args().url));
  protected readonly isInternal = computed(() => sanitizeInternalPath(this.args().url) !== null);
}
