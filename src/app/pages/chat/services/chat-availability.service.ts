import { Injectable, inject, signal } from '@angular/core';
import type { ChatStatus } from '../../../../shared/chat-contract';
import { ChatApiClient } from './chat-api.client';

/**
 * Consulta `/api/status` al abrir el chat. Si falla o no responde 200, el chat sigue
 * habilitado y los errores se muestran al enviar (Req 13.8).
 */
@Injectable({ providedIn: 'root' })
export class ChatAvailabilityService {
  private readonly api = inject(ChatApiClient);

  private readonly _status = signal<ChatStatus | null>(null);
  readonly status = this._status.asReadonly();

  async check(signal?: AbortSignal): Promise<ChatStatus | null> {
    const result = await this.api.status(signal);
    this._status.set(result);
    return result;
  }
}
