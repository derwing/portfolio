#!/usr/bin/env node
// Falla si el bundle público (dist/portfolio) contiene secretos o contenido de servidor.
// Uso: node scripts/check-bundle-secrets.mjs [directorio]  (o BUNDLE_DIR=...). Por defecto dist/portfolio.
// Solo se muestran archivo y patrón, nunca el valor encontrado.
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = resolve(process.argv[2] ?? process.env['BUNDLE_DIR'] ?? join(root, 'dist/portfolio'));
const EXTENSIONS = new Set(['.js', '.css', '.html', '.json', '.txt', '.xml', '.map']);

// Marcadores de la System_Instruction: se leen de su fuente para no duplicarlos.
const instructionSource = await readFile(join(root, 'netlify/lib/system-instruction.ts'), 'utf8');
const markers = [...instructionSource.matchAll(/export const (SYSTEM_INSTRUCTION_MARKER\w*)\s*=\s*'([^']+)'/g)].map(
  ([, name, value]) => ({ label: `marcador ${name}`, test: (text) => text.includes(value) })
);
if (markers.length === 0) {
  console.error('No se encontraron marcadores SYSTEM_INSTRUCTION_MARKER* en netlify/lib/system-instruction.ts.');
  process.exit(1);
}

// Frases únicas de src/resources/knowledge.md que no están en los JSON i18n públicos.
// Duplicadas a propósito: si cambian en knowledge.md, actualizarlas aquí.
const KNOWLEDGE_SENTINELS = [
  'Asistente de Recursos Audiovisuales',
  'auditor interno para lograr la certificación ISO 9001',
  'personalicé herramientas Atlassian'
];

const checks = [
  ...['GEMINI_API_KEY', 'CHAT_IP_SALT', 'TURNSTILE_SECRET', '@google/genai'].map((literal) => ({
    label: literal,
    test: (text) => text.includes(literal)
  })),
  { label: 'clave con formato AIza…', test: (text) => /AIza[0-9A-Za-z_-]{35}/.test(text) },
  { label: 'clave con formato AQ.…', test: (text) => /AQ\.[0-9A-Za-z_-]{20,}/.test(text) },
  ...markers,
  ...KNOWLEDGE_SENTINELS.map((phrase, i) => ({
    label: `frase centinela de knowledge.md #${i + 1}`,
    test: (text) => text.includes(phrase)
  }))
];

async function* walk(current) {
  for (const entry of await readdir(current, { withFileTypes: true })) {
    const path = join(current, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (EXTENSIONS.has(extname(entry.name).toLowerCase())) yield path;
  }
}

const info = await stat(dir).catch(() => null);
if (!info?.isDirectory()) {
  console.error(`No existe ${dir}. Ejecuta primero "npm run build".`);
  process.exit(1);
}

let scanned = 0;
let failures = 0;
for await (const file of walk(dir)) {
  scanned++;
  const text = await readFile(file, 'utf8');
  for (const { label, test } of checks) {
    if (test(text)) {
      failures++;
      console.error(`FALLO ${relative(dir, file)}: ${label}`);
    }
  }
}

if (scanned === 0) {
  console.error(`No se encontraron archivos para revisar en ${dir}.`);
  process.exit(1);
}
if (failures > 0) {
  console.error(`check:bundle: ${failures} hallazgo(s) en ${scanned} archivos.`);
  process.exit(1);
}
console.log(`check:bundle OK: ${scanned} archivos sin secretos ni marcadores.`);
