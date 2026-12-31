import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { serve } from '@hono/node-server';

import { app } from './app.js';

/**
 * Local Hono API server for live Supabase integration testing.
 *
 * Credentials are read from environment variables only; when api/.env exists
 * its values are loaded into process.env (without overriding variables that
 * are already set) purely as local developer convenience. The file is
 * gitignored and nothing from it is logged.
 */
function loadLocalEnvFile(): void {
  const file = path.resolve(process.cwd(), '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const pair = line.split('=', 2);
    if (pair.length !== 2 || !pair[0].trim()) continue;
    const key = pair[0].trim();
    if (process.env[key] === undefined) {
      process.env[key] = pair[1].trim();
    }
  }
}

loadLocalEnvFile();

const port = Number(process.env.PORT ?? 8787);
const hostname = process.env.HOST ?? '0.0.0.0';

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(JSON.stringify({ event: 'api_listening', host: info.address ?? hostname, port: info.port }));
});
