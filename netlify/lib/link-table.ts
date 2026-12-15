import type {
  ArchitectureActionArgs,
  ContactActionArgs,
  CvActionArgs,
  LearningActionArgs,
  RecommendationsActionArgs,
  ProjectActionArgs
} from '../../src/shared/chat-contract/types';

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
    description: 'Plataforma web donde los usuarios construyen su historia médica y la comparten por QR y PIN.',
    stack: ['Angular', 'Angular Material'],
    url: 'https://www.aidpass.com'
  },
  'aidpass-alert': {
    name: 'AidPass Alert',
    description: 'App móvil con casi 9 tipos de alerta de emergencia (médica, sismo, secuestro) para seres queridos.',
    stack: ['Flutter', 'Dart', 'Firebase'],
    url: AIDPASS_ALERT_URL
  },
  'aidpass-alert-watch': {
    name: 'AidPass Alert for Watch',
    description: 'Versión para reloj inteligente de AidPass Alert, sincronizada con móvil y web.',
    stack: ['Flutter', 'Dart', 'Firebase'],
    url: AIDPASS_ALERT_URL
  },
  'portfolio-ai': {
    name: 'Portafolio con asistente de IA',
    description: 'Este sitio: portafolio con un asistente de IA (Angular 21, Netlify Functions y Gemini).',
    stack: ['Angular 21', 'PrimeNG 21', 'Node.js', 'Netlify Functions', 'Gemini API'],
    // La tarjeta enlaza al código: el visitante ya está en el sitio.
    url: 'https://github.com/derwing/portfolio'
  },
  laes: {
    name: 'LAES',
    description: 'Web para gestionar las clases en línea y las agendas de los estudiantes de un profesor de inglés.',
    stack: ['Angular 18', 'TailwindCSS', 'NgRx'],
    url: 'https://laes.netlify.app'
  },
  'consentimiento-informado': {
    name: 'Consentimiento Informado',
    description:
      'Web app con la que los pacientes de una IPS diligencian sus consentimientos informados antes de la cita.',
    stack: ['Angular 18', 'PrimeNG 18', 'Firebase'],
    url: 'https://consentimientoinformado.com.co'
  }
} as const satisfies Record<string, ProjectEntry>;

export type ProjectId = keyof typeof PROJECTS;

export const CONTACT: ContactActionArgs = {
  email: 'mailto:derwing.medina@gmail.com',
  linkedin: 'https://www.linkedin.com/in/derwing/',
  github: 'https://github.com/derwing'
};

/** Perfiles de práctica de programación (badges). */
export const LEARNING: LearningActionArgs = {
  codingChallenges: 'https://coding-challenges.dev/profile/derwingmedina',
  hackerrank: 'https://www.hackerrank.com/profile/DerwingMedina'
};
/**
 * URL del CV: ruta interna del mismo origen. Angular copia `src/resources/CV.pdf` a
 * `assets/cv/CV.pdf` en el build (angular.json), así funciona igual en producción y en previews.
 * Si vale `null`, `show_cv` no se resuelve.
 */
export const CV_PATH = '/assets/cv/CV.pdf';
export const CV: { readonly url: string | null } = { url: CV_PATH };

/** Página interna que muestra el diagrama de arquitectura del asistente. */
export const ARCHITECTURE_PATH = '/how-it-works';
export type ResolvedAction =
  | { readonly name: 'show_cv'; readonly args: CvActionArgs }
  | { readonly name: 'show_project'; readonly args: ProjectActionArgs }
  | { readonly name: 'show_contact'; readonly args: ContactActionArgs }
  | { readonly name: 'show_learning'; readonly args: LearningActionArgs }
  | { readonly name: 'show_recommendations'; readonly args: RecommendationsActionArgs }
  | { readonly name: 'show_architecture'; readonly args: ArchitectureActionArgs };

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
    case 'show_learning':
      return { name: 'show_learning', args: { ...LEARNING } };
    case 'show_recommendations':
      return { name: 'show_recommendations', args: {} };
    case 'show_architecture':
      return { name: 'show_architecture', args: { url: ARCHITECTURE_PATH } };
    default:
      return null;
  }
}
