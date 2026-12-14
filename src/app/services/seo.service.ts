import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { filter, merge, take } from 'rxjs';
import { resolveLanguage } from './language';
import { OG_IMAGE_PATH, OG_LOCALES, SEO_PATHS, SITE_URL, SeoKey } from './seo.config';

@Injectable({
  providedIn: 'root'
})
export class SeoService {
  private started = false;

  constructor(
    private title: Title,
    private meta: Meta,
    private router: Router,
    private translate: TranslateService,
    @Inject(DOCUMENT) private document: Document
  ) {}

  /** Starts updating title and meta tags on every navigation and language change. */
  init(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    merge(
      this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
      this.translate.onLangChange
    ).subscribe(() => this.update());
  }

  update(): void {
    const key = this.currentKey();
    const base = `seo.${key}`;
    this.translate
      .get([`${base}.title`, `${base}.description`])
      .pipe(take(1))
      .subscribe((texts) => {
        const title = texts[`${base}.title`] as string;
        const description = texts[`${base}.description`] as string;
        const lang = resolveLanguage(this.translate.currentLang, this.translate.defaultLang);
        const url = SITE_URL + SEO_PATHS[key];
        this.title.setTitle(title);
        this.meta.updateTag({ name: 'description', content: description });
        this.meta.updateTag({ property: 'og:title', content: title });
        this.meta.updateTag({ property: 'og:description', content: description });
        this.meta.updateTag({ property: 'og:url', content: url });
        this.meta.updateTag({ property: 'og:locale', content: OG_LOCALES[lang] ?? OG_LOCALES['en'] ?? 'en_US' });
        this.meta.updateTag({ property: 'og:image', content: SITE_URL + OG_IMAGE_PATH });
        this.meta.updateTag({ name: 'twitter:title', content: title });
        this.meta.updateTag({ name: 'twitter:description', content: description });
        this.meta.updateTag({ name: 'twitter:image', content: SITE_URL + OG_IMAGE_PATH });
        this.document.documentElement.lang = lang;
        this.setCanonical(url);
      });
  }

  private currentKey(): SeoKey {
    let route: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let key: unknown;
    while (route) {
      key = route.data['seoKey'] ?? key;
      route = route.firstChild;
    }
    return key === 'chat' || key === 'howItWorks' || key === 'education' || key === 'projects' ? key : 'home';
  }

  private setCanonical(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
