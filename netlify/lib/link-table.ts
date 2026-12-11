import type { ContactActionArgs, CvActionArgs, ProjectActionArgs } from '../../src/shared/chat-contract/types';

/**
 * Link_Table: única fuente de URLs que el asistente puede entregar.
 * El modelo solo elige una función y un id; cualquier URL en los argumentos se ignora.
 * Los ids deben coincidir con los de la sección 3 de src/resources/knowledge.md.
 */

export interface ProjectEntry {
  readonly name: string;
  readonly description: string;
  readonly stack: readonly string[];
  readonly url: string;
}

// Excepción documentada: aidpass-alert y aidpass-alert-watch comparten la misma URL de
// Google Play (la versión para reloj se publica en la misma ficha).
const AIDPASS_ALERT_URL = 'https://play.google.com/store/apps/details?id=com.aidpass.alertapp';

export const PROJECTS = {
  'aidpass-web': {
    name: 'AidPass (plataforma web)',
    description: 'Plataforma web de AidPass.',
    stack: ['Angular', 'Angular Material'],
    url: 'https://www.aidpass.com'
  },
  'aidpass-alert': {
    name: 'AidPass Alert',
    description: 'App móvil para enviar alertas de emergencia médica a seres queridos.',
    stack: ['Flutter', 'Dart'],
    url: AIDPASS_ALERT_URL
  },
  'aidpass-alert-watch': {
    name: 'AidPass Alert for Watch',
    description: 'Versión para smartwatch de las alertas de emergencia médica.',
    stack: ['Flutter', 'Dart'],
    url: AIDPASS_ALERT_URL
  },
  'aidpass-first-responder': {
    name: 'First Responder (AidPass)',
    description: 'App móvil de AidPass para primeros respondientes.',
    stack: ['Ionic'],
    url: 'https://play.google.com/store/apps/details?id=app.aidpass.firstresponder'
  },
  laes: {
    name: 'LAES',
    description: 'Aplicación web con manejo de estado centralizado.',
    stack: ['Angular 18', 'TailwindCSS', 'NgRx'],
    url: 'https://laes.netlify.app'
  },
  'consentimiento-informado': {
    name: 'Consentimiento Informado',
    description: 'Aplicación web de consentimiento informado.',
    stack: ['Angular 18', 'PrimeNG 18', 'Firebase'],
    url: 'https://consentimientoinformado.com.co'
  },
  'finanzas-ai': {
    name: 'Finanzas con AI',
    description: 'Aplicación web de finanzas personales con IA.',
    stack: ['Angular 18', 'AI', 'PrimeNG', 'TailwindCSS'],
    url: 'https://cuotas-tc.netlify.app/'
  },
  ulalovers: {
    name: 'UlaLovers',
    description: 'Aplicación web construida con Ionic.',
    stack: ['Ionic', 'REST API'],
    url: 'https://ulalovers.com/tabs/hometab'
  },
  'romulo-betancourt': {
    name: 'Rómulo Betancourt',
    description: 'Sitio web de un instituto educativo.',
    stack: ['WordPress'],
    url: 'https://www.romulobetancourt.edu.ve'
  },
  'gift-app': {
    name: 'GiftApp',
    description: 'Aplicación web de regalos.',
    stack: ['Angular', 'REST API'],
    url: 'https://dm-gift-app.netlify.app/'
  }
} as const satisfies Record<string, ProjectEntry>;

export type ProjectId = keyof typeof PROJECTS;

export const CONTACT: ContactActionArgs = {
  email: 'mailto:derwing.medina@gmail.com',
  linkedin: 'https://www.linkedin.com/in/derwing/',
  github: 'https://github.com/derwing'
};

/**
 * URL del CV: ruta interna del mismo origen. Angular copia `src/resources/CV.pdf` a
 * `assets/cv/CV.pdf` en el build (angular.json), así funciona igual en producción y en previews.
 * Si vale `null`, `show_cv` no se resuelve.
 */
export const CV_PATH = '/assets/cv/CV.pdf';
export const CV: { readonly url: string | null } = { url: CV_PATH };

export type ResolvedAction =
  | { readonly name: 'show_cv'; readonly args: CvActionArgs }
  | { readonly name: 'show_project'; readonly args: ProjectActionArgs }
  | { readonly name: 'show_contact'; readonly args: ContactActionArgs };

function isProjectId(id: unknown): id is ProjectId {
  return typeof id === 'string' && Object.hasOwn(PROJECTS, id);
}

/**
 * Convierte una tool call del modelo en una acción con URLs de la Link_Table.
 * Ignora cualquier URL presente en `args`. Devuelve `null` para funciones no
 * declaradas, ids ausentes o `show_cv` sin URL.
 */
export function resolveToolCall(name: string, args: unknown): ResolvedAction | null {
  switch (name) {
    case 'show_cv':
      return CV.url === null ? null : { name: 'show_cv', args: { url: CV.url } };
    case 'show_project': {
      const id = (args as { id?: unknown } | null | undefined)?.id;
      return isProjectId(id) ? { name: 'show_project', args: { id, url: PROJECTS[id].url } } : null;
    }
    case 'show_contact':
      return { name: 'show_contact', args: { ...CONTACT } };
    default:
      return null;
  }
}
