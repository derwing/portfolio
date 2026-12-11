import { getStore } from '@netlify/blobs';
import type { Config, Context } from '@netlify/functions';
import { createBlobCounterStore, storePrefixForContext } from '../lib/blob-counter';
import { createChatHandler } from '../lib/chat-handler';
import { loadConfig, readSecrets } from '../lib/config';
import { GeminiClient } from '../lib/gemini-client';
import { createBlobFlagReader } from '../lib/guard';
import { loadKnowledge } from '../lib/knowledge-loader';

/** Adaptador fino: cablea las dependencias reales. La lógica vive en `lib/chat-handler.ts`. */

let handleChat: ReturnType<typeof createChatHandler> | undefined;

// El contexto de deploy solo se conoce en la primera petición. Se reutiliza el handler entre
// invocaciones para conservar la caché de 30 s del Kill_Switch dentro del guard.
function getHandler(deployContext: string | undefined): ReturnType<typeof createChatHandler> {
  handleChat ??= createChatHandler({
    gemini: (apiKey) => new GeminiClient({ apiKey, timeoutMs: loadConfig().timeoutMs }),
    counters: createBlobCounterStore({ deployContext }),
    flagReader: createBlobFlagReader(deployContext),
    loadKnowledge,
    config: loadConfig,
    secrets: readSecrets,
    saveSample: async (key, sample) => {
      const store = getStore({ name: `${storePrefixForContext(deployContext)}chat-samples`, consistency: 'strong' });
      await store.setJSON(key, sample);
    },
    saveGap: async (key, gap) => {
      const store = getStore({ name: `${storePrefixForContext(deployContext)}chat-gaps`, consistency: 'strong' });
      await store.setJSON(key, gap);
    }
  });
  return handleChat;
}

export default async function handler(request: Request, context: Context): Promise<Response> {
  return getHandler(context.deploy?.context)(request, {
    ip: context.ip,
    waitUntil: (promise) => context.waitUntil(promise)
  });
}

export const config: Config = { path: '/api/chat' };
