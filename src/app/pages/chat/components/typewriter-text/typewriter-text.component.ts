import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';

const CHAR_INTERVAL_MS = 18;

@Component({
  selector: 'app-typewriter-text',
  templateUrl: './typewriter-text.component.html',
  styleUrl: './typewriter-text.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TypewriterTextComponent {
  readonly text = input.required<string>();

  private readonly view = inject(DOCUMENT).defaultView;
  private readonly destroyRef = inject(DestroyRef);
  private readonly visibleLength = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  protected readonly visibleText = computed(() => this.text().slice(0, this.visibleLength()));

  constructor() {
    this.destroyRef.onDestroy(() => this.stopTimer());

    effect(() => {
      const full = this.text();
      this.stopTimer();
      if (this.prefersReducedMotion() || full.length === 0) {
        this.visibleLength.set(full.length);
        return;
      }
      this.visibleLength.set(0);
      this.timer = setInterval(() => {
        const next = this.visibleLength() + 1;
        this.visibleLength.set(next);
        if (next >= full.length) {
          this.stopTimer();
        }
      }, CHAR_INTERVAL_MS);
    });
  }

  private prefersReducedMotion(): boolean {
    return this.view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
