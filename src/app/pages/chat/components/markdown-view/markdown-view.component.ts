import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { sanitizeLinkHref } from '../../utils/link-sanitizer';
import { parseMarkdown } from '../../utils/markdown-parser';

/** Pinta el AST de `parseMarkdown` sin `innerHTML`: solo nodos de plantilla. */
@Component({
  selector: 'app-markdown-view',
  imports: [NgTemplateOutlet, TranslatePipe],
  templateUrl: './markdown-view.component.html',
  styleUrl: './markdown-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MarkdownViewComponent {
  readonly text = input.required<string>();
  protected readonly nodes = computed(() => parseMarkdown(this.text()));

  /** Defensa en profundidad: el parser ya sanea, pero la vista no confía en el AST. */
  protected safeHref(href: string): string | null {
    return sanitizeLinkHref(href);
  }
}
