import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractProjectIds } from './knowledge-tools';
import { ARCHITECTURE_PATH, CONTACT, CV, PROJECTS } from './link-table';

const KNOWLEDGE_PATH = path.resolve(__dirname, '../../src/resources/knowledge.md');
const projectEntries = Object.entries(PROJECTS);
const allUrls: string[] = [...projectEntries.map(([, project]) => project.url), ...Object.values(CONTACT)];

describe('Link_Table', () => {
  it('todas las URLs son https: o mailto: y válidas', () => {
    for (const url of allUrls) {
      expect(() => new URL(url), url).not.toThrow();
      expect(['https:', 'mailto:'], url).toContain(new URL(url).protocol);
    }
  });

  it('los proyectos usan https: y el correo usa mailto:', () => {
    for (const [id, project] of projectEntries) {
      expect(new URL(project.url).protocol, id).toBe('https:');
    }
    expect(new URL(CONTACT.email).protocol).toBe('mailto:');
  });

  it('no contiene la coma sobrante de Google Play (apps/,details)', () => {
    for (const url of allUrls) {
      expect(url).not.toContain('apps/,details');
    }
    expect(PROJECTS['aidpass-alert'].url).toContain('/store/apps/details?id=');
  });

  it('aidpass-alert y aidpass-alert-watch comparten URL (excepción documentada) y el resto son únicas', () => {
    expect(PROJECTS['aidpass-alert-watch'].url).toBe(PROJECTS['aidpass-alert'].url);
    const others = projectEntries.filter(([id]) => id !== 'aidpass-alert-watch').map(([, project]) => project.url);
    expect(new Set(others).size).toBe(others.length);
  });

  it('no incluye proyectos de Frontend Mentor ni de práctica', () => {
    const forbidden = /frontend[\s-]?mentor|countries|multistep|multi-step|notification|qr[\s-]?component|pipes|bases/i;
    for (const [id, project] of projectEntries) {
      expect(`${id} ${project.name} ${project.url}`).not.toMatch(forbidden);
      expect(project.url).not.toContain('frontendmentor');
    }
  });

  it('el contacto solo expone correo, LinkedIn y GitHub, sin teléfono ni WhatsApp', () => {
    expect(Object.keys(CONTACT).sort()).toEqual(['email', 'github', 'linkedin']);
    for (const url of Object.values(CONTACT)) {
      expect(url).not.toMatch(/^tel:|wa\.me|whatsapp|api\.whatsapp/i);
    }
  });

  it('el CV es una ruta interna del mismo origen al PDF publicado', () => {
    expect(CV.url).toBe('/assets/cv/CV.pdf');
    expect(CV.url).toMatch(/^\/(?!\/)/);
    // El PDF fuente existe y angular.json lo copia a assets/cv.
    expect(() => readFileSync(path.resolve(__dirname, '../../src/resources/CV.pdf'))).not.toThrow();
    expect(readFileSync(path.resolve(__dirname, '../../angular.json'), 'utf8')).toContain('"output": "assets/cv"');
  });

  it('la ruta de arquitectura es interna, coincide con la ruta del sitio y knowledge.md la documenta', () => {
    expect(ARCHITECTURE_PATH).toMatch(/^\/(?!\/)/);
    const route = readFileSync(
      path.resolve(__dirname, '../../src/app/pages/how-it-works/how-it-works.route.ts'),
      'utf8'
    );
    expect(route).toContain(`path: '${ARCHITECTURE_PATH.slice(1)}'`);
    expect(readFileSync(KNOWLEDGE_PATH, 'utf8')).toContain(`\`${ARCHITECTURE_PATH}\``);
  });
  it('los ids coinciden exactamente con los de knowledge.md', () => {
    const knowledgeIds = extractProjectIds(readFileSync(KNOWLEDGE_PATH, 'utf8'));
    expect(knowledgeIds.length).toBeGreaterThan(0);
    expect(Object.keys(PROJECTS).sort()).toEqual([...knowledgeIds].sort());
  });
});
