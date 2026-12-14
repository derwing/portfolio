import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateLoader, TranslateModule, TranslateService } from '@ngx-translate/core';
import { EmptyTranslateLoader } from '../../testing/testing-providers';
import { SITE_URL } from './seo.config';
import { SeoService } from './seo.service';

@Component({ template: '', standalone: true })
class DummyComponent {}

describe('SeoService', () => {
  let service: SeoService;
  let router: Router;
  let translate: TranslateService;

  const meta = (selector: string) => document.head.querySelector(selector)?.getAttribute('content');

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot({ loader: { provide: TranslateLoader, useClass: EmptyTranslateLoader } })],
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', component: DummyComponent, data: { seoKey: 'chat' } },
          { path: 'how-it-works', component: DummyComponent, data: { seoKey: 'howItWorks' } },
          { path: 'home', component: DummyComponent, data: { seoKey: 'home' } },
          { path: 'education', component: DummyComponent, data: { seoKey: 'education' } },
          { path: 'projects', component: DummyComponent, data: { seoKey: 'projects' } }
        ])
      ]
    });
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      seo: {
        chat: { title: 'Chat EN', description: 'Chat description EN' },
        howItWorks: { title: 'How EN', description: 'How description EN' },
        home: { title: 'Home EN', description: 'Home description EN' },
        education: { title: 'Education EN', description: 'Education description EN' },
        projects: { title: 'Projects EN', description: 'Projects description EN' }
      }
    });
    translate.setTranslation('es', {
      seo: {
        home: { title: 'Inicio ES', description: 'Descripción ES' },
        education: { title: 'Educación ES', description: 'Educación descripción ES' },
        projects: { title: 'Proyectos ES', description: 'Proyectos descripción ES' }
      }
    });
    translate.use('en');
    router = TestBed.inject(Router);
    service = TestBed.inject(SeoService);
    service.init();
  });

  afterEach(() => {
    document.documentElement.lang = 'en';
  });

  const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');

  it('sets title, description, og:url and canonical "/" for the chat route', async () => {
    await router.navigateByUrl('/');
    expect(document.title).toBe('Chat EN');
    expect(meta('meta[name="description"]')).toBe('Chat description EN');
    expect(meta('meta[property="og:title"]')).toBe('Chat EN');
    expect(meta('meta[property="og:url"]')).toBe(`${SITE_URL}/`);
    expect(canonical()).toBe(`${SITE_URL}/`);
    expect(meta('meta[name="twitter:title"]')).toBe('Chat EN');
  });

  it('sets title and canonical "/how-it-works" for the how-it-works route', async () => {
    await router.navigateByUrl('/how-it-works');
    expect(document.title).toBe('How EN');
    expect(canonical()).toBe(`${SITE_URL}/how-it-works`);
  });
  it('sets title, og:url and canonical "/home" for the home route', async () => {
    await router.navigateByUrl('/home');
    expect(document.title).toBe('Home EN');
    expect(meta('meta[name="description"]')).toBe('Home description EN');
    expect(meta('meta[property="og:url"]')).toBe(`${SITE_URL}/home`);
    expect(canonical()).toBe(`${SITE_URL}/home`);
  });

  it('updates title and canonical per route', async () => {
    await router.navigateByUrl('/education');
    expect(document.title).toBe('Education EN');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}/education`);
    await router.navigateByUrl('/projects');
    expect(document.title).toBe('Projects EN');
  });

  it('updates the texts and html lang when the language changes', async () => {
    await router.navigateByUrl('/projects');
    translate.use('es');
    expect(document.title).toBe('Proyectos ES');
    expect(document.documentElement.lang).toBe('es');
    expect(meta('meta[property="og:locale"]')).toBe('es_ES');
  });

  it('does not subscribe twice when init is called again', async () => {
    const spy = spyOn(service, 'update').and.callThrough();
    service.init();
    await router.navigateByUrl('/education');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
