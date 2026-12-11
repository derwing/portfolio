import type { Config, Context } from '@netlify/functions';
import { createBlobCounterStore } from '../lib/blob-counter';
import { loadConfig, readSecrets } from '../lib/config';
import { createFeedbackHandler } from '../lib/feedback-handler';

export const config: Config = { path: '/api/feedback' };

export default async (request: Request, context: Context): Promise<Response> => {
  const handler = createFeedbackHandler({
    counters: createBlobCounterStore({ deployContext: context.deploy?.context }),
    config: loadConfig(),
    ipSalt: readSecrets().ipSalt
  });
  return handler(request, { ip: context.ip });
};
