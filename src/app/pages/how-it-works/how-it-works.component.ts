import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';
import { AppShellComponent } from '../chat/components/app-shell/app-shell.component';
import { SiteHeaderComponent } from '../chat/components/site-header/site-header.component';

/** Tarjetas técnicas: las claves viven en `howItWorks.cards.<clave>` de los JSON de i18n. */
export const HOW_IT_WORKS_CARDS = [
  { key: 'frontend', icon: 'pi-desktop' },
  { key: 'backend', icon: 'pi-server' },
  { key: 'ai', icon: 'pi-sparkles' },
  { key: 'data', icon: 'pi-database' },
  { key: 'security', icon: 'pi-shield' },
  { key: 'quality', icon: 'pi-check-circle' }
] as const;

export const REPO_URL = 'https://github.com/derwing/portfolio';
const DIAGRAM_BASE = '/assets/images/ai-assistant-architecture';

@Component({
  selector: 'app-how-it-works-page',
  imports: [RouterLink, TranslatePipe, AppShellComponent, SiteHeaderComponent],
  templateUrl: './how-it-works.component.html',
  styleUrl: './how-it-works.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HowItWorksPageComponent {
  protected readonly cards = HOW_IT_WORKS_CARDS;
  protected readonly repoUrl = REPO_URL;
  /** Dimensiones reales de los diagramas (px). */
  protected readonly width = 1800;
  protected readonly height = 1080;
  private readonly translate = inject(TranslateService);
  private readonly lang = toSignal(this.translate.onLangChange.pipe(map((event) => event.lang)), {
    initialValue: this.translate.currentLang || this.translate.defaultLang
  });
  /** Español usa el diagrama en español; en y fr usan la versión en inglés. */
  protected readonly diagram = computed(() => {
    const base = this.lang() === 'es' ? DIAGRAM_BASE : `${DIAGRAM_BASE}.en`;
    return { webp: `${base}.webp`, png: `${base}.png`, svg: `${base}.svg` };
  });
}
