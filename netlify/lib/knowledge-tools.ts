/**
 * Utilidades puras sobre `src/resources/knowledge.md`.
 *
 * Sin importaciones: el archivo se puede cargar con Node 22 mediante type
 * stripping (`scripts/pending-checklist.mjs`), así que solo usa sintaxis
 * tipada borrable (nada de `enum` ni `namespace`).
 */

export type PendingMarkerKind = 'COMPLETAR' | 'CONFIRMAR' | 'DECIDIR';

export interface PendingMarker {
  /** Marca encontrada. */
  marker: PendingMarkerKind;
  /** Línea (base 1) dentro del archivo. */
  line: number;
  /** Título del encabezado `## ` vigente ('' si no hay). */
  section: string;
}

const SECTION_HEADING = /^##\s+(.+?)\s*$/;
const PROJECTS_SECTION = /^3\.(\s|$)/;
const PROJECT_HEADING_ID = /^####\s+id:\s*`([^`]+)`\s*$/;
const TABLE_ROW_ID = /^\|\s*`([^`]+)`\s*\|/;
const MARKER = /\[(COMPLETAR|CONFIRMAR|DECIDIR)\b[^\]]*\]/g;

function splitLines(raw: string): string[] {
  return raw.split(/\r?\n/);
}

/**
 * Quita los comentarios HTML (también multilínea) conservando el número de
 * líneas. Devuelve, por cada línea, el texto visible fuera de comentarios.
 */
function stripHtmlComments(lines: string[]): string[] {
  let inComment = false;
  return lines.map((line) => {
    let out = '';
    let rest = line;
    while (rest.length > 0) {
      if (inComment) {
        const end = rest.indexOf('-->');
        if (end === -1) {
          rest = '';
        } else {
          inComment = false;
          rest = rest.slice(end + 3);
        }
      } else {
        const start = rest.indexOf('<!--');
        if (start === -1) {
          out += rest;
          rest = '';
        } else {
          out += rest.slice(0, start);
          inComment = true;
          rest = rest.slice(start + 4);
        }
      }
    }
    return out;
  });
}

/**
 * Ids de proyecto de la sección 3, en orden de aparición y sin duplicados.
 * Formato real: encabezados `#### id: \`...\`` y filas de tabla con el id en
 * backticks en la primera columna.
 */
export function extractProjectIds(raw: string): string[] {
  const lines = stripHtmlComments(splitLines(raw));
  const ids: string[] = [];
  let inProjects = false;
  for (const line of lines) {
    const heading = SECTION_HEADING.exec(line);
    if (heading) {
      inProjects = PROJECTS_SECTION.test(heading[1] ?? '');
      continue;
    }
    if (!inProjects) {
      continue;
    }
    const id = (PROJECT_HEADING_ID.exec(line) ?? TABLE_ROW_ID.exec(line))?.[1];
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  }
  return ids;
}

/**
 * Marcas `[COMPLETAR…]`, `[CONFIRMAR…]` y `[DECIDIR…]` con su línea y sección.
 * Ignora el preámbulo previo al primer `## ` (instrucciones de uso) y los
 * comentarios HTML.
 */
export function listPendingMarkers(raw: string): PendingMarker[] {
  const lines = stripHtmlComments(splitLines(raw));
  const markers: PendingMarker[] = [];
  let section: string | null = null;
  lines.forEach((line, index) => {
    const heading = SECTION_HEADING.exec(line);
    if (heading) {
      section = heading[1] ?? '';
      return;
    }
    if (section === null) {
      return;
    }
    for (const match of line.matchAll(MARKER)) {
      markers.push({
        marker: match[1] as PendingMarkerKind,
        line: index + 1,
        section
      });
    }
  });
  return markers;
}
