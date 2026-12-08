import type { Config, Context } from '@netlify/functions';
import { createBlobCounterStore } from '../lib/blob-counter';
import { loadConfig, readSecrets } from '../lib/config';
import { createBlobFlagReader } from '../lib/guard';
import { handleStatus } from '../lib/status-handler';

export default async function handler(request: Request, context: Context): Promise<Response> {
  const deployContext = context.deploy?.context;
  return handleStatus(request, context.ip, {
    counters: createBlobCounterStore({ deployContext }),
    readFlag: createBlobFlagReader(deployContext),
    config: loadConfig(),
    ipSalt: readSecrets().ipSalt
  });
}

export const config: Config = { path: '/api/status' };
