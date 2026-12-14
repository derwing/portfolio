import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { RECOMMENDATIONS } from '../../recomendations/recomendations.data';
import { sanitizeLinkHref } from '../utils/link-sanitizer';

/** Recomendaciones públicas del portafolio: nombre, cargo y LinkedIn, con enlace a los testimonios completos. */
@Component({
  selector: 'app-recommendations-card',
  imports: [RouterLink, TranslateModule],
  templateUrl: './recommendations-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RecommendationsCardComponent {
  protected readonly people = RECOMMENDATIONS.map((r) => ({
    name: r.name,
    charge: r.charge,
    linkedin: sanitizeLinkHref(r.linkedin)
  }));
}
