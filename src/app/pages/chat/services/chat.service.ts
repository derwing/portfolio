import { Injectable, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import type { ChatLang, FeedbackVote, StreamEvent } from '../../../../shared/chat-contract';
import { resolveLanguage } from '../../../services/language';
import type { ChatAction, ChatErrorView, ChatMessage } from '../models/chat-view.models';
import { interruptedError, mapStreamError, networkError } from '../utils/error-mapper';
import { buildRequestMessages, canSend } from '../utils/request-builder';
import { ChatApiClient, ChatApiError } from './chat-api.client';

export type ChatPhase = 'idle' | 'thinking' | 'streaming' | 'error';

export interface ChatState {
  readonly messages: readonly ChatMessage[];
  readonly phase: ChatPhase;
  readonly error: ChatErrorView | null;
  readonly remaining: number | null;
}

export const INITIAL_CHAT_STATE: ChatState = {
  messages: [],
  phase: 'idle',
  error: null,
  remaining: null
};

const KNOWN_ACTIONS: ReadonlySet<string> = new Set([
  'show_cv',
  'show_project',
  'show_contact',
  'show_learning',
  'show_recommendations',
  'show_architecture'
]);

function updateLast(
  messages: readonly ChatMessage[],
  change: (last: ChatMessage) => ChatMessage | null
): readonly ChatMessage[] {
  const last = messages[messages.length - 1];
  if (last?.role !== 'model') {
    return messages;
  }
  const next = change(last);
  return next === null ? messages.slice(0, -1) : [...messages.slice(0, -1), next];
}

/**
 * Aplica un evento del stream al estado, sin mutarlo. Las acciones con nombre
 * desconocido se ignoran. Un error con texto parcial conserva el texto y marca la
 * respuesta como incompleta (`error`); sin texto elimina la respuesta vacía.
 */
export function applyEvent(state: ChatState, event: StreamEvent): ChatState {
  switch (event.type) {
    case 'token':
      return {
        ...state,
        phase: 'streaming',
        messages: updateLast(state.messages, (m) => ({
          ...m,
          text: m.text + event.data.t,
          status: 'streaming'
        }))
      };
    case 'action': {
      const data = event.data as { name: string };
      if (!KNOWN_ACTIONS.has(data.name)) {
        return state;
      }
      return {
        ...state,
        messages: updateLast(state.messages, (m) => ({
          ...m,
          actions: [...m.actions, event.data as ChatAction]
        }))
      };
    }
    case 'done':
      return {
        ...state,
        phase: 'idle',
        error: null,
        remaining: event.data.remaining ?? state.remaining,
        messages: updateLast(state.messages, (m) => ({ ...m, status: 'complete' }))
      };
    case 'error':
      return failState(state, mapStreamError(event.data.code));
  }
}

function failState(state: ChatState, error: ChatErrorView): ChatState {
  return {
    ...state,
    phase: 'error',
    error,
    messages: updateLast(state.messages, (m) =>
      m.text.trim() === '' && m.actions.length === 0 ? null : { ...m, status: 'error' }
    )
  };
}

function abortState(state: ChatState): ChatState {
  return {
    ...state,
    phase: 'idle',
    messages: updateLast(state.messages, (m) =>
      m.status !== 'streaming' ? m : m.text.trim() === '' && m.actions.length === 0 ? null : { ...m, status: 'aborted' }
    )
  };
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly api = inject(ChatApiClient);
  private readonly translate = inject(TranslateService);

  private readonly state = signal<ChatState>(INITIAL_CHAT_STATE);
  private controller: AbortController | null = null;
  private nextId = 0;

  readonly messages = computed(() => this.state().messages);
  readonly phase = computed(() => this.state().phase);
  readonly error = computed(() => this.state().error);
  readonly remaining = computed(() => this.state().remaining);
  readonly hasStarted = computed(() => this.state().messages.length > 0);

  async send(text: string): Promise<void> {
    if (this.busy() || !canSend(text)) {
      return;
    }
    this.state.update((s) => ({
      ...s,
      error: null,
      messages: [...s.messages, this.newMessage('user', text, 'complete')]
    }));
    await this.run();
  }

  /** Aborta la respuesta en curso y conserva el texto parcial. */
  stop(): void {
    this.controller?.abort();
  }

  /** Descarta la última respuesta del asistente y vuelve a pedirla. */
  async regenerate(): Promise<void> {
    if (this.busy()) {
      return;
    }
    const messages = this.state().messages;
    const trimmed = messages[messages.length - 1]?.role === 'model' ? messages.slice(0, -1) : messages;
    if (trimmed[trimmed.length - 1]?.role !== 'user') {
      return;
    }
    this.state.update((s) => ({ ...s, error: null, phase: 'idle', messages: trimmed }));
    await this.run();
  }

  /** Nueva conversación: aborta lo pendiente y vacía el estado. */
  reset(): void {
    this.controller?.abort();
    this.controller = null;
    this.state.set(INITIAL_CHAT_STATE);
  }

  /** Registra el voto del mensaje; si el envío falla, vuelve a habilitarlo. */
  async vote(messageId: string, vote: FeedbackVote): Promise<void> {
    const target = this.state().messages.find((m) => m.id === messageId);
    if (target?.role !== 'model' || target.vote !== undefined) {
      return;
    }
    this.setVote(messageId, vote);
    const ok = await this.api.feedback(vote);
    if (!ok) {
      this.setVote(messageId, undefined);
    }
  }

  private busy(): boolean {
    const phase = this.state().phase;
    return phase === 'thinking' || phase === 'streaming';
  }

  private lang(): ChatLang {
    const resolved = resolveLanguage(this.translate.currentLang, this.translate.defaultLang);
    return resolved === 'es' ? 'es' : 'en';
  }

  private newMessage(role: ChatMessage['role'], text: string, status: ChatMessage['status']): ChatMessage {
    return { id: `m${++this.nextId}`, role, text, status, actions: [] };
  }

  private setVote(messageId: string, vote: FeedbackVote | undefined): void {
    this.state.update((s) => ({
      ...s,
      messages: s.messages.map((m) => {
        if (m.id !== messageId) {
          return m;
        }
        if (vote !== undefined) {
          return { ...m, vote };
        }
        return { id: m.id, role: m.role, text: m.text, status: m.status, actions: m.actions };
      })
    }));
  }

  private async run(): Promise<void> {
    const messages = buildRequestMessages(this.state().messages.map((m) => ({ role: m.role, text: m.text })));
    if (messages.length === 0) {
      return;
    }
    const controller = new AbortController();
    this.controller = controller;
    this.state.update((s) => ({
      ...s,
      phase: 'thinking',
      error: null,
      messages: [...s.messages, this.newMessage('model', '', 'streaming')]
    }));
    try {
      for await (const event of this.api.stream({ messages, lang: this.lang() }, controller.signal)) {
        if (this.controller !== controller) {
          return;
        }
        this.state.update((s) => applyEvent(s, event));
      }
    } catch (error) {
      if (this.controller === controller) {
        const view = error instanceof ChatApiError ? error.view : networkError();
        this.state.update((s) => failState(s, view));
      }
      return;
    } finally {
      if (this.controller === controller) {
        this.controller = null;
      }
    }
    // El stream terminó sin error: o hubo evento terminal o se abortó.
    if (controller.signal.aborted) {
      if (this.state().phase !== 'idle' || this.hasStreamingMessage()) {
        this.state.update(abortState);
      }
    } else if (this.state().phase === 'thinking' || this.state().phase === 'streaming') {
      this.state.update((s) => failState(s, interruptedError()));
    }
  }

  private hasStreamingMessage(): boolean {
    return this.state().messages.some((m) => m.status === 'streaming');
  }
}
