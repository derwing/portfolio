import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../testing/testing-providers';
import { HOW_IT_WORKS_CARDS, HowItWorksPageComponent } from './how-it-works.component';
import { HOW_IT_WORKS_ROUTE } from './how-it-works.route';

describe('HowItWorksPageComponent', () => {
  let fixture: ComponentFixture<HowItWorksPageComponent>;
  let el: HTMLElement;
  let translate: TranslateService;

  const create = (lang: string) => {
    translate = TestBed.inject(TranslateService);
    translate.setTranslation(lang, {
      howItWorks: { diagram: { alt: `alt-${lang}` } }
    });
    translate.use(lang);
    fixture = TestBed.createComponent(HowItWorksPageComponent);
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HowItWorksPageComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
  });

  const imgSrc = () => el.querySelector('img')?.getAttribute('src');

  it('has a single h1 and the route is lazy without the classic navbar', () => {
    create('es');
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(HOW_IT_WORKS_ROUTE.path).toBe('how-it-works');
    expect(HOW_IT_WORKS_ROUTE.loadComponent).toBeDefined();
    expect(HOW_IT_WORKS_ROUTE.data).toEqual({ seoKey: 'howItWorks', hideNavbar: true });
  });

  it('back link points to the chat', () => {
    create('es');
    expect(el.querySelector('a.back')?.getAttribute('href')).toBe('/');
  });

  it('uses the Spanish diagram for es', () => {
    create('es');
    expect(imgSrc()).toBe('/assets/images/ai-assistant-architecture.png');
    expect(el.querySelector('.diagram__link')?.getAttribute('href')).toBe(
      '/assets/images/ai-assistant-architecture.svg'
    );
  });

  it('uses the English diagram for en and fr, and follows language changes', () => {
    create('en');
    expect(imgSrc()).toBe('/assets/images/ai-assistant-architecture.en.png');
    translate.use('es');
    fixture.detectChanges();
    expect(imgSrc()).toBe('/assets/images/ai-assistant-architecture.png');
    translate.use('fr');
    fixture.detectChanges();
    expect(imgSrc()).toBe('/assets/images/ai-assistant-architecture.en.png');
  });

  it('declares the real image size and the translated alt', () => {
    create('en');
    const img = el.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('width')).toBe('1800');
    expect(img.getAttribute('height')).toBe('1080');
    expect(img.getAttribute('alt')).toBe('alt-en');
  });

  it('renders every technical card plus the repo card', () => {
    create('en');
    expect(el.querySelectorAll('li.card').length).toBe(HOW_IT_WORKS_CARDS.length + 1);
  });

  it('opens the repository safely', () => {
    create('en');
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
    expect(el.querySelector('.card__link')?.getAttribute('href')).toBe('https://github.com/derwing/portfolio');
  });
});
