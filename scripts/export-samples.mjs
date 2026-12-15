#!/usr/bin/env node
// Descarga en un solo CSV la muestra aleatoria (20 %) de preguntas de los visitantes
// (tienda `chat-samples` de Netlify Blobs; fecha, idioma y texto, sin IP ni cabeceras).
//
// Uso:  npm run samples:export                     -> producción
//       npm run samples:export -- --preview        -> deploy previews
//       npm run samples:export -- --since 2025-01-01 --out samples.csv
//
// Necesita en el entorno (o en .env, ignorado por git):
//   NETLIFY_SITE_ID     -> Project configuration > General > Project ID
//   NETLIFY_AUTH_TOKEN  -> User settings > Applications > Personal access tokens
// Requiere Node >= 22.6 (type stripping): reutiliza netlify/lib/samples-export.ts.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { getStore } from '@netlify/blobs';

const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 6)) {
  console.error(`Se requiere Node >= 22.6 (actual ${process.versions.node}). Ejecuta: nvm use 22`);
  process.exit(2);
}

const { values } = parseArgs({
  options: {
    preview: { type: 'boolean', default: false },
    since: { type: 'string' },
    out: { type: 'string' }
  }
});

if (existsSync('.env')) process.loadEnvFile('.env');
const siteID = process.env['NETLIFY_SITE_ID'];
const token = process.env['NETLIFY_AUTH_TOKEN'];
if (!siteID || !token) {
  console.error('Faltan NETLIFY_SITE_ID y/o NETLIFY_AUTH_TOKEN (en el entorno o en .env).');
  process.exit(2);
}

let sinceDay = null;
if (values.since !== undefined) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.since)) {
    console.error('--since debe tener el formato AAAA-MM-DD.');
    process.exit(2);
  }
  sinceDay = values.since.replace(/-/g, '');
}

const { samplesToCsv, isQuestionSample } = await import(
  new URL('../netlify/lib/samples-export.ts', import.meta.url).href
);

const storeName = `${values.preview ? 'deploy-preview-' : ''}chat-samples`;
const store = getStore({ name: storeName, siteID, token });

const samples = [];
let skipped = 0;
try {
  for await (const page of store.list({ paginate: true })) {
    for (const { key } of page.blobs) {
      if (sinceDay !== null && key.slice(0, 8) < sinceDay) continue;
      const value = await store.get(key, { type: 'json' });
      if (isQuestionSample(value)) samples.push(value);
      else skipped++;
    }
  }
} catch (error) {
  const status = error && typeof error === 'object' && 'status' in error ? ` (HTTP ${error.status})` : '';
  console.error(`No se pudo leer la tienda ${storeName}${status}. Revisa NETLIFY_SITE_ID y NETLIFY_AUTH_TOKEN.`);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const out = values.out ?? path.join('exports', `samples-${values.preview ? 'preview-' : ''}${today}.csv`);
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, samplesToCsv(samples), 'utf8');
console.log(
  `${samples.length} preguntas de muestra exportadas a ${out}${skipped ? ` (${skipped} registros ignorados)` : ''}.`
);
