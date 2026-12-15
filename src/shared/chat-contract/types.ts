export const CHAT_LIMITS = {
  maxMessages: 12,
  maxTextLength: 500,
  maxBodyBytes: 16_384
} as const;

export type ChatRole = 'user' | 'model';
export type ChatLang = 'es' | 'en';

export interface ChatMessageDto {
  readonly role: ChatRole;
  readonly text: string;
}

export interface ChatRequest {
  readonly messages: readonly ChatMessageDto[];
  readonly lang?: ChatLang;
}

export type StreamErrorCode = 'RATE_LIMIT' | 'UPSTREAM' | 'INVALID' | 'FORBIDDEN' | 'BLOCKED';

export type PreStreamErrorCode =
  | 'INVALID'
  | 'FORBIDDEN'
  | 'METHOD_NOT_ALLOWED'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMIT'
  | 'CHAT_DISABLED'
  | 'CAP_REACHED'
  | 'UNAVAILABLE';

export type PreStreamStatus = 400 | 403 | 405 | 413 | 429 | 503;

export interface PreStreamError {
  readonly error: PreStreamErrorCode;
}

export type ActionName =
  'show_cv' | 'show_project' | 'show_contact' | 'show_learning' | 'show_recommendations' | 'show_architecture';

export interface CvActionArgs {
  readonly url: string;
}

export interface ProjectActionArgs {
  readonly id: string;
  readonly url: string;
}

export interface ContactActionArgs {
  readonly email: string;
  readonly linkedin: string;
  readonly github: string;
}

export interface LearningActionArgs {
  readonly codingChallenges: string;
  readonly hackerrank: string;
}

/** Sin argumentos: la tarjeta usa los datos públicos de recomendaciones del portafolio. */
export type RecommendationsActionArgs = Readonly<Record<string, never>>;

/** Ruta interna de la Link_Table (`/how-it-works`). */
export interface ArchitectureActionArgs {
  readonly url: string;
}
export type StreamEvent =
  | { readonly type: 'token'; readonly data: { readonly t: string } }
  | {
      readonly type: 'action';
      readonly data: { readonly name: 'show_cv'; readonly args: CvActionArgs };
    }
  | {
      readonly type: 'action';
      readonly data: { readonly name: 'show_project'; readonly args: ProjectActionArgs };
    }
  | {
      readonly type: 'action';
      readonly data: { readonly name: 'show_contact'; readonly args: ContactActionArgs };
    }
  | {
      readonly type: 'action';
      readonly data: { readonly name: 'show_learning'; readonly args: LearningActionArgs };
    }
  | {
      readonly type: 'action';
      readonly data: { readonly name: 'show_recommendations'; readonly args: RecommendationsActionArgs };
    }
  | {
      readonly type: 'action';
      readonly data: { readonly name: 'show_architecture'; readonly args: ArchitectureActionArgs };
    }
  | { readonly type: 'done'; readonly data: { readonly remaining?: number } }
  | { readonly type: 'error'; readonly data: { readonly code: StreamErrorCode } };

export type FeedbackVote = 'up' | 'down';

export interface FeedbackRequest {
  readonly vote: FeedbackVote;
}

export interface ChatStatus {
  readonly enabled: boolean;
  readonly capReached: boolean;
}

export type ValidationResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: 'INVALID' };
