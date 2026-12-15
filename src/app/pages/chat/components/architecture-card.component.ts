import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import type { ArchitectureActionArgs } from '../../../../shared/chat-contract';
import { sanitizeInternalPath } from '../utils/link-sanitizer';

/** Enlace interno a `/how-it-works`, con el diagrama de arquitectura del asistente. */
@Component({
  selector: 'app-architecture-card',
  imports: [RouterLink, TranslateModule],
  templateUrl: './architecture-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ArchitectureCardComponent {
  readonly args = input.required<ArchitectureActionArgs>();
  protected readonly path = computed(() => sanitizeInternalPath(this.args().url));
}
