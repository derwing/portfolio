import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../testing/testing-providers';
import { LATEST_COURSES } from '../../latest-courses/latest-courses.data';
import { ContactCardComponent } from './contact-card.component';
import { ArchitectureCardComponent } from './architecture-card.component';
import { CvDownloadCardComponent } from './cv-download-card.component';
import { LearningCardComponent } from './learning-card.component';
import { ProjectCardComponent } from './project-card.component';
import { RecommendationsCardComponent } from './recommendations-card.component';
import { RECOMMENDATIONS } from '../../recomendations/recomendations.data';

function setup<T>(type: new () => T): ComponentFixture<T> {
  TestBed.configureTestingModule({ imports: [type, ...TESTING_IMPORTS], providers: TESTING_PROVIDERS });
  return TestBed.createComponent(type);
}

function anchors(fixture: ComponentFixture<unknown>): HTMLAnchorElement[] {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a'));
}

describe('Chat action cards', () => {
  describe('CvDownloadCard', () => {
    it('pinta un enlace https con rel seguro', () => {
      const f = setup(CvDownloadCardComponent);
      f.componentRef.setInput('args', { url: 'https://example.com/cv.pdf' });
      f.detectChanges();
      const [a] = anchors(f);
      expect(a.getAttribute('href')).toBe('https://example.com/cv.pdf');
      expect(a.target).toBe('_blank');
      expect(a.rel).toBe('noopener noreferrer');
    });

    it('pinta la ruta interna del CV con descarga directa', () => {
      const f = setup(CvDownloadCardComponent);
      f.componentRef.setInput('args', { url: '/assets/cv/CV.pdf' });
      f.detectChanges();
      const [a] = anchors(f);
      expect(a.getAttribute('href')).toBe('/assets/cv/CV.pdf');
      expect(a.getAttribute('download')).toBe('Derwing-Medina-CV.pdf');
      expect(a.rel).toBe('noopener noreferrer');
    });
    it('no pinta enlace con href inseguro', () => {
      const f = setup(CvDownloadCardComponent);
      f.componentRef.setInput('args', { url: 'javascript:alert(1)' });
      f.detectChanges();
      expect(anchors(f).length).toBe(0);
    });
  });

  describe('ProjectCard', () => {
    function withProject(): ComponentFixture<ProjectCardComponent> {
      const f = setup(ProjectCardComponent);
      const t = TestBed.inject(TranslateService);
      t.setTranslation('es', {
        chat: { projects: { laes: { name: 'LAES', description: 'Desc', stack: ['Angular', 'NgRx'] } } }
      });
      t.use('es');
      return f;
    }

    it('pinta nombre, stack y enlace con rel seguro', () => {
      const f = withProject();
      f.componentRef.setInput('args', { id: 'laes', url: 'https://laes.netlify.app' });
      f.detectChanges();
      const el = f.nativeElement as HTMLElement;
      expect(el.textContent).toContain('LAES');
      expect(el.textContent).toContain('NgRx');
      const [a] = anchors(f);
      expect(a.rel).toBe('noopener noreferrer');
      expect(a.target).toBe('_blank');
    });

    it('no pinta enlace con href inseguro', () => {
      const f = withProject();
      f.componentRef.setInput('args', { id: 'laes', url: 'http://laes.netlify.app' });
      f.detectChanges();
      expect(anchors(f).length).toBe(0);
    });

    it('no renderiza la tarjeta si el id no tiene entrada i18n', () => {
      const f = withProject();
      f.componentRef.setInput('args', { id: 'desconocido', url: 'https://example.com' });
      f.detectChanges();
      expect((f.nativeElement as HTMLElement).querySelector('section')).toBeNull();
    });
  });

  describe('LearningCard', () => {
    const args = {
      codingChallenges: 'https://coding-challenges.dev/profile/x',
      hackerrank: 'https://www.hackerrank.com/profile/x'
    };
    it('pinta los cursos del home y los perfiles con rel seguro', () => {
      const f = setup(LearningCardComponent);
      f.componentRef.setInput('args', args);
      f.detectChanges();
      const el = f.nativeElement as HTMLElement;
      expect(el.querySelectorAll('.chat-card__tag').length).toBe(6);
      expect(el.textContent).toContain(LATEST_COURSES[0].name);
      const external = anchors(f).filter((a) => a.target === '_blank');
      expect(external.map((a) => a.getAttribute('href'))).toEqual([args.codingChallenges, args.hackerrank]);
      external.forEach((a) => expect(a.rel).toBe('noopener noreferrer'));
      // El primer curso tiene plataforma conocida y se muestra junto al nombre.
      expect(el.textContent).toContain('freeCodeCamp');
    });
    it('enlaza a la lista completa de cursos del sitio clásico en la misma pestaña', () => {
      const f = setup(LearningCardComponent);
      f.componentRef.setInput('args', args);
      f.detectChanges();
      const all = anchors(f).find((a) => a.getAttribute('href') === '/home#section5');
      expect(all).toBeDefined();
      expect(all?.target).toBe('');
    });
    it('omite enlaces inseguros', () => {
      const f = setup(LearningCardComponent);
      f.componentRef.setInput('args', { codingChallenges: 'javascript:x', hackerrank: 'http://h.com' });
      f.detectChanges();
      expect(anchors(f).filter((a) => a.target === '_blank').length).toBe(0);
    });
  });
  describe('RecommendationsCard', () => {
    it('lista a quienes recomiendan con su LinkedIn y enlaza a los testimonios del home', () => {
      const f = setup(RecommendationsCardComponent);
      f.detectChanges();
      const el = f.nativeElement as HTMLElement;
      expect(el.querySelectorAll('.chat-card__list li').length).toBe(RECOMMENDATIONS.length);
      for (const r of RECOMMENDATIONS) {
        expect(el.textContent).toContain(r.name);
        expect(el.textContent).toContain(r.charge);
      }
      const external = anchors(f).filter((a) => a.target === '_blank');
      expect(external.length).toBe(RECOMMENDATIONS.length);
      external.forEach((a) => expect(a.rel).toBe('noopener noreferrer'));
      expect(anchors(f).some((a) => a.getAttribute('href') === '/home#section6')).toBe(true);
    });
  });
  describe('ArchitectureCard', () => {
    it('enlaza a la ruta interna /how-it-works en la misma pestaña', () => {
      const f = setup(ArchitectureCardComponent);
      f.componentRef.setInput('args', { url: '/how-it-works' });
      f.detectChanges();
      const [a] = anchors(f);
      expect(a.getAttribute('href')).toBe('/how-it-works');
      expect(a.target).toBe('');
    });
    it('no pinta enlace con una URL externa o insegura', () => {
      const f = setup(ArchitectureCardComponent);
      f.componentRef.setInput('args', { url: 'javascript:alert(1)' });
      f.detectChanges();
      expect(anchors(f).length).toBe(0);
    });
  });
  describe('ContactCard', () => {
    const args = {
      email: 'mailto:a@b.com',
      linkedin: 'https://www.linkedin.com/in/x/',
      github: 'https://github.com/x'
    };

    it('pinta correo, LinkedIn y GitHub sin tel: ni wa.me', () => {
      const f = setup(ContactCardComponent);
      f.componentRef.setInput('args', args);
      f.detectChanges();
      const hrefs = anchors(f).map((a) => a.getAttribute('href') ?? '');
      expect(hrefs).toEqual([args.email, args.linkedin, args.github]);
      expect(hrefs.some((h) => h.startsWith('tel:') || h.includes('wa.me'))).toBeFalse();
      anchors(f)
        .filter((a) => a.target === '_blank')
        .forEach((a) => expect(a.rel).toBe('noopener noreferrer'));
    });

    it('omite enlaces inseguros', () => {
      const f = setup(ContactCardComponent);
      f.componentRef.setInput('args', { ...args, linkedin: 'javascript:x', email: 'tel:+57300' });
      f.detectChanges();
      expect(anchors(f).length).toBe(1);
    });
  });
});
