#!/usr/bin/env node
// Imprime la Pending_Checklist de src/resources/knowledge.md agrupada por sección.
// Requiere Node >= 22.6 (type stripping); reutiliza netlify/lib/knowledge-tools.ts.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 6)) {
  console.error(`Se requiere Node >= 22.6 (actual ${process.versions.node}).`);
  process.exit(1);
}

const { listPendingMarkers } = await import(new URL('../netlify/lib/knowledge-tools.ts', import.meta.url).href);

const knowledgePath = fileURLToPath(new URL('../src/resources/knowledge.md', import.meta.url));
const markers = listPendingMarkers(await readFile(knowledgePath, 'utf8'));

const bySection = new Map();
for (const m of markers) {
  const list = bySection.get(m.section) ?? [];
  list.push(m);
  bySection.set(m.section, list);
}

console.log('Pending_Checklist (src/resources/knowledge.md)\n');
for (const [section, items] of bySection) {
  console.log(`## ${section} (${items.length})`);
  for (const { marker, line } of items) {
    console.log(`  - L${line} [${marker}]`);
  }
  console.log('');
}

const totals = { COMPLETAR: 0, CONFIRMAR: 0, DECIDIR: 0 };
for (const m of markers) {
  totals[m.marker] += 1;
}
console.log(
  `Total: ${markers.length} pendientes ` +
    `(COMPLETAR: ${totals.COMPLETAR}, CONFIRMAR: ${totals.CONFIRMAR}, DECIDIR: ${totals.DECIDIR}) ` +
    `en ${bySection.size} secciones`
);
