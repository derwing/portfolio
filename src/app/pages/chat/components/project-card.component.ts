import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { map, merge, startWith } from 'rxjs';
import type { ProjectActionArgs } from '../../../../shared/chat-contract';
import { sanitizeLinkHref } from '../utils/link-sanitizer';

interface ProjectView {
  readonly name: string;
  readonly description: string;
  readonly stack: readonly string[];
}

@Component({
  selector: 'app-project-card',
  imports: [TranslateModule],
  templateUrl: './project-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectCardComponent {
  private readonly translate = inject(TranslateService);

  readonly args = input.required<ProjectActionArgs>();

  // Cambia al cargar traducciones o cambiar de idioma, para reevaluar `project`.
  private readonly translationsTick = toSignal(
    merge(this.translate.onLangChange, this.translate.onTranslationChange).pipe(
      map(() => Symbol()),
      startWith(Symbol())
    )
  );

  protected readonly href = computed(() => sanitizeLinkHref(this.args().url));

  /** `null` si el id no tiene entrada i18n: la tarjeta no se pinta. */
  protected readonly project = computed<ProjectView | null>(() => {
    this.translationsTick();
    const base = `chat.projects.${this.args().id}`;
    const name = this.read(`${base}.name`);
    const description = this.read(`${base}.description`);
    if (typeof name !== 'string' || typeof description !== 'string') {
      return null;
    }
    const stack = this.read(`${base}.stack`);
    return {
      name,
      description,
      stack: Array.isArray(stack)
        ? stack.filter((s): s is string => typeof s === 'string')
        : typeof stack === 'string'
          ? [stack]
          : []
    };
  });

  /** `instant` devuelve la propia clave si no existe; en ese caso se trata como ausente. */
  private read(key: string): unknown {
    const value: unknown = this.translate.instant(key);
    return value === key ? undefined : value;
  }
}
