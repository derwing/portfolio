import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import type { LearningActionArgs } from '../../../../shared/chat-contract';
import { LATEST_COURSES } from '../../latest-courses/latest-courses.data';
import { sanitizeLinkHref } from '../utils/link-sanitizer';

const VISIBLE_COURSES = 6;

@Component({
  selector: 'app-learning-card',
  imports: [RouterLink, TranslateModule],
  templateUrl: './learning-card.component.html',
  styleUrl: './chat-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LearningCardComponent {
  readonly args = input.required<LearningActionArgs>();

  protected readonly courses = LATEST_COURSES.slice(0, VISIBLE_COURSES);
  protected readonly codingChallenges = computed(() => sanitizeLinkHref(this.args().codingChallenges));
  protected readonly hackerrank = computed(() => sanitizeLinkHref(this.args().hackerrank));
}
