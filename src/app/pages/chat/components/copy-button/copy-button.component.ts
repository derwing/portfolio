import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
const COPIED_MS = 2000;
/** Copia `text` al portapapeles. Sin Clipboard API o si falla, no muestra error. */
@Component({
  selector: 'app-copy-button',
  imports: [TranslatePipe],
  template: `
    <button type="button" class="copy" (click)="copy()">
      <i class="pi" [class.pi-copy]="!copied()" [class.pi-check]="copied()" aria-hidden="true"></i>
      {{ (copied() ? 'chat.actions.copied' : 'chat.actions.copy') | translate }}
    </button>
    <span class="copy__status" aria-live="polite">{{ copied() ? ('chat.actions.copied' | translate) : '' }}</span>
  `,
  styleUrl: './copy-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CopyButtonComponent {
  readonly text = input.required<string>();
  protected readonly copied = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }
  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.text());
    } catch {
      return;
    }
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), COPIED_MS);
  }
}
