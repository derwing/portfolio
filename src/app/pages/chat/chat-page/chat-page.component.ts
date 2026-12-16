import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import type { FeedbackVote } from '../../../../shared/chat-contract';
import { AppShellComponent } from '../components/app-shell/app-shell.component';
import { ChatInputComponent } from '../components/chat-input/chat-input.component';
import { ArchitectureCardComponent } from '../components/architecture-card.component';
import { ContactCardComponent } from '../components/contact-card.component';
import { LearningCardComponent } from '../components/learning-card.component';
import { RecommendationsCardComponent } from '../components/recommendations-card.component';
import { CvDownloadCardComponent } from '../components/cv-download-card.component';
import { ErrorBannerComponent } from '../components/error-banner/error-banner.component';
import { FeedbackButtonsComponent } from '../components/feedback-buttons/feedback-buttons.component';
import { HowItWorksCardComponent } from '../components/how-it-works-card/how-it-works-card.component';
import { MessageListComponent } from '../components/message-list/message-list.component';
import { PrivacyNoticeComponent } from '../components/privacy-notice/privacy-notice.component';
import { ProjectCardComponent } from '../components/project-card.component';
import { SiteHeaderComponent } from '../components/site-header/site-header.component';
import { SuggestionChipsComponent } from '../components/suggestion-chips/suggestion-chips.component';
import { TypewriterTextComponent } from '../components/typewriter-text/typewriter-text.component';
import { ChatAvailabilityService } from '../services/chat-availability.service';
import { ChatService } from '../services/chat.service';

/**
 * Página del chat. El `<main id="main">` y el skip link los aporta `AppComponent`
 * (el chat se pinta dentro de ese `main`), por eso aquí el contenido va en una `section`.
 */
@Component({
  selector: 'app-chat-page',
  imports: [
    RouterLink,
    TranslateModule,
    ButtonModule,
    AppShellComponent,
    ChatInputComponent,
    ArchitectureCardComponent,
    ContactCardComponent,
    LearningCardComponent,
    RecommendationsCardComponent,
    CvDownloadCardComponent,
    ErrorBannerComponent,
    FeedbackButtonsComponent,
    HowItWorksCardComponent,
    MessageListComponent,
    PrivacyNoticeComponent,
    ProjectCardComponent,
    SiteHeaderComponent,
    SuggestionChipsComponent,
    TypewriterTextComponent
  ],
  templateUrl: './chat-page.component.html',
  styleUrl: './chat-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatPageComponent {
  protected readonly chat = inject(ChatService);
  private readonly availability = inject(ChatAvailabilityService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly busy = computed(() => this.chat.phase() === 'thinking' || this.chat.phase() === 'streaming');
  protected readonly disabledKey = computed<string | null>(() => {
    const status = this.availability.status();
    if (status === null) {
      return null;
    }
    if (!status.enabled) {
      return 'chat.errors.disabled';
    }
    return status.capReached ? 'chat.errors.cap-reached' : null;
  });

  private readonly composer = viewChild<ElementRef<HTMLElement>>('composer');
  /** Altura actual del composer fijo; la lista de mensajes la reserva como espacio inferior. */
  protected readonly composerHeight = signal(0);

  constructor() {
    effect((onCleanup) => {
      const el = this.composer()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver(() => this.composerHeight.set(el.offsetHeight));
      observer.observe(el);
      onCleanup(() => observer.disconnect());
    });
    const controller = new AbortController();
    this.destroyRef.onDestroy(() => controller.abort());
    void this.availability.check(controller.signal);
  }

  protected send(text: string): void {
    void this.chat.send(text);
  }

  protected retry(): void {
    void this.chat.regenerate();
  }

  protected vote(messageId: string, vote: FeedbackVote): void {
    void this.chat.vote(messageId, vote);
  }
}
