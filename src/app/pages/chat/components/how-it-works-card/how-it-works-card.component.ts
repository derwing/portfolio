import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
/** Tarjeta del estado inicial que lleva a `/how-it-works`. El único elemento enfocable es el enlace. */
@Component({
  selector: 'app-how-it-works-card',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './how-it-works-card.component.html',
  styleUrl: './how-it-works-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(click)': 'open($event)' }
})
export class HowItWorksCardComponent {
  protected readonly steps = [0, 1, 2, 3] as const;
  private readonly router = inject(Router);
  protected open(event: Event): void {
    if ((event.target as HTMLElement).closest('a')) {
      return;
    }
    void this.router.navigateByUrl('/how-it-works');
  }
}
