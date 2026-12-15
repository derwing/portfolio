import type {
  ArchitectureActionArgs,
  ChatRole,
  ContactActionArgs,
  CvActionArgs,
  FeedbackVote,
  LearningActionArgs,
  ProjectActionArgs,
  RecommendationsActionArgs
} from '../../../../shared/chat-contract';

export type MessageStatus = 'streaming' | 'complete' | 'aborted' | 'error';

export type ChatAction =
  | { readonly name: 'show_cv'; readonly args: CvActionArgs }
  | { readonly name: 'show_project'; readonly args: ProjectActionArgs }
  | { readonly name: 'show_contact'; readonly args: ContactActionArgs }
  | { readonly name: 'show_learning'; readonly args: LearningActionArgs }
  | { readonly name: 'show_recommendations'; readonly args: RecommendationsActionArgs }
  | { readonly name: 'show_architecture'; readonly args: ArchitectureActionArgs };

export interface ChatMessage {
  readonly id: string;
  readonly role: ChatRole;
  readonly text: string;
  readonly status: MessageStatus;
  readonly actions: readonly ChatAction[];
  readonly vote?: FeedbackVote;
}

export type ChatErrorKind =
  | 'rate-limit'
  | 'unavailable'
  | 'disabled'
  | 'cap-reached'
  | 'forbidden'
  | 'network'
  | 'interrupted'
  | 'upstream'
  | 'blocked'
  | 'invalid';

export interface ChatErrorView {
  readonly kind: ChatErrorKind;
  readonly retryAfterSeconds?: number;
  readonly showClassicLink: boolean;
}

export type InlineNode =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'strong'; readonly children: readonly InlineNode[] }
  | { readonly kind: 'em'; readonly children: readonly InlineNode[] }
  | { readonly kind: 'link'; readonly href: string; readonly children: readonly InlineNode[] };

export type MarkdownNode =
  | { readonly kind: 'paragraph'; readonly children: readonly InlineNode[] }
  | {
      readonly kind: 'list';
      readonly ordered: boolean;
      readonly items: readonly (readonly InlineNode[])[];
    };
