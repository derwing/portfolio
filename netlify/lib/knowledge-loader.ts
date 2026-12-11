import { readFile } from 'node:fs/promises';
import path from 'node:path';

/** Tamaño máximo (caracteres) del conocimiento ya filtrado. */
export const KNOWLEDGE_MAX_CHARS = 60000;
/** Presupuesto (caracteres) de instrucción + conocimiento + historial. */
export const CONTEXT_BUDGET_CHARS = 90000;

const KNOWLEDGE_RELATIVE_PATH = 'src/resources/knowledge.md';

/** Error controlado: el mensaje no incluye contenido del archivo. */
export class KnowledgeLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KnowledgeLoadError';
  }
}

const INTERNAL_COMMENT = /<!--\s*internal:[\s\S]*?-->/gi;
const INTERNAL_QUOTE_START = /^\s*>\s*\[INTERNAL\]/i;
const USAGE_QUOTE_START = /^\s*>\s*\*{0,2}\s*Instrucciones de uso/i;
const QUOTE_LINE = /^\s*>/;
const H2 = /^##\s+(?!#)/;
const DISCREPANCIES_H2 = /^##\s+(?:\d+[a-z]?\.?\s*)?Discrepancias\b/i;
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;

/** Quita los bloques `> ...` consecutivos que empiezan donde `start` coincide. */
function dropQuoteBlocks(lines: string[], start: RegExp): string[] {
  const out: string[] = [];
  let skipping = false;
  for (const line of lines) {
    if (skipping) {
      if (QUOTE_LINE.test(line)) {
        continue;
      }
      skipping = false;
    }
    if (start.test(line)) {
      skipping = true;
      continue;
    }
    out.push(line);
  }
  return out;
}

/** Quita la sección `## N. Discrepancias...` hasta el siguiente `## ` o el final. */
function dropDiscrepancies(lines: string[]): string[] {
  const out: string[] = [];
  let skipping = false;
  for (const line of lines) {
    if (DISCREPANCIES_H2.test(line)) {
      skipping = true;
      continue;
    }
    if (skipping && H2.test(line)) {
      skipping = false;
    }
    if (!skipping) {
      out.push(line);
    }
  }
  return out;
}

/** Colapsa líneas en blanco repetidas y separadores `---` huérfanos o duplicados. */
function tidy(lines: string[]): string[] {
  const compact: string[] = [];
  for (const line of lines) {
    const trimmed = line.replace(/\s+$/, '');
    if (trimmed === '' && (compact.length === 0 || compact[compact.length - 1] === '')) {
      continue;
    }
    compact.push(trimmed);
  }
  const result: string[] = [];
  for (const line of compact) {
    if (HR.test(line)) {
      let prev = result.length - 1;
      while (prev >= 0 && result[prev] === '') {
        prev--;
      }
      if (prev >= 0 && HR.test(result[prev] ?? '')) {
        continue;
      }
    }
    result.push(line);
  }
  while (result.length > 0) {
    const last = result[result.length - 1] ?? '';
    if (last === '' || HR.test(last)) {
      result.pop();
    } else {
      break;
    }
  }
  return result;
}

/**
 * Filtra el contenido de knowledge.md para el prompt. Puro e idempotente.
 * Quita: bloque de instrucciones de uso, sección de discrepancias y notas internas
 * (`<!-- internal: ... -->`, `> [INTERNAL] ...`). Conserva los marcadores
 * `[COMPLETAR]`/`[CONFIRMAR]` del cuerpo y la sección de temas prohibidos.
 */
export function filterKnowledge(raw: string): string {
  const withoutComments = raw.replace(/\r\n?/g, '\n').replace(INTERNAL_COMMENT, '');
  let lines = withoutComments.split('\n');
  lines = dropQuoteBlocks(lines, USAGE_QUOTE_START);
  lines = dropQuoteBlocks(lines, INTERNAL_QUOTE_START);
  lines = dropDiscrepancies(lines);
  return tidy(lines).join('\n') + '\n';
}

export function resolveKnowledgePath(): string {
  return path.resolve(process.env['LAMBDA_TASK_ROOT'] ?? process.cwd(), KNOWLEDGE_RELATIVE_PATH);
}

let cache: string | undefined;

/** Lee, filtra y cachea en memoria el conocimiento. Lanza `KnowledgeLoadError` si falla. */
export async function loadKnowledge(): Promise<string> {
  if (cache !== undefined) {
    return cache;
  }
  const resolved = resolveKnowledgePath();
  try {
    const raw = await readFile(resolved, 'utf8');
    const filtered = filterKnowledge(raw);
    if (filtered.trim() === '') {
      throw new Error('empty');
    }
    cache = filtered;
    return filtered;
  } catch {
    // Solo la ruta resuelta: nunca el contenido ni el mensaje original.
    console.error(`knowledge-loader: no se pudo cargar el conocimiento desde ${resolved}`);
    throw new KnowledgeLoadError('KNOWLEDGE_UNAVAILABLE');
  }
}

/** Solo para pruebas: vacía la caché en memoria. */
export function resetKnowledgeCache(): void {
  cache = undefined;
}
