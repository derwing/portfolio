import type { ChatLang, ChatMessageDto } from '../../src/shared/chat-contract/types';

/**
 * Huecos de conocimiento: preguntas que el asistente no pudo responder con `knowledge.md`.
 * El modelo lo señala con la herramienta invisible `report_missing_info(topic)`; el servidor
 * guarda un registro por pregunta en la tienda `chat-gaps` (sin IP, hash ni cabeceras) y
 * `npm run gaps:export` los descarga todos en un CSV.
 *
 * Este módulo no importa código de ejecución (solo tipos) para que el script de exportación
 * pueda cargarlo con el type stripping de Node 22.
 */

export const GAP_TOOL_NAME = 'report_missing_info';
export const GAP_QUESTION_MAX = 500;
export const GAP_TOPIC_MAX = 120;
export const GAP_ANSWER_MAX = 300;

export interface KnowledgeGap {
  /** ISO 8601 UTC. */
  readonly ts: string;
  readonly lang: ChatLang;
  /** Última pregunta del visitante, truncada. */
  readonly question: string;
  /** Tema que faltaba, según el modelo. */
  readonly topic: string;
  /** Extracto de lo que respondió el asistente. */
  readonly answer: string;
}

// eslint-disable-next-line no-control-regex -- quita caracteres de control a propósito
const CONTROL_CHARS = /[\u0000-\u001f\u007f]+/g;

function clean(value: string, max: number): string {
  return value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Extrae el tema de los argumentos de la tool call; vacío si no es un texto. */
export function gapTopic(args: unknown): string {
  const topic = (args as { topic?: unknown } | null | undefined)?.topic;
  return typeof topic === 'string' ? clean(topic, GAP_TOPIC_MAX) : '';
}

export function buildKnowledgeGap(
  messages: readonly ChatMessageDto[],
  lang: ChatLang,
  topic: string,
  answer: string,
  nowMs: number
): KnowledgeGap | null {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUser) return null;
  return {
    ts: new Date(nowMs).toISOString(),
    lang,
    question: clean(lastUser.text, GAP_QUESTION_MAX),
    topic: clean(topic, GAP_TOPIC_MAX),
    answer: clean(answer, GAP_ANSWER_MAX)
  };
}

/** Clave `{yyyymmdd}/{uuid}`: la limpieza la reconoce por la fecha. */
export function gapKey(nowMs: number, uuid: string = crypto.randomUUID()): string {
  const day = new Date(nowMs).toISOString().slice(0, 10).replace(/-/g, '');
  return `${day}/${uuid}`;
}

export function isKnowledgeGap(value: unknown): value is KnowledgeGap {
  const v = value as Partial<Record<keyof KnowledgeGap, unknown>> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.ts === 'string' &&
    (v.lang === 'es' || v.lang === 'en') &&
    typeof v.question === 'string' &&
    typeof v.topic === 'string' &&
    typeof v.answer === 'string'
  );
}

/**
 * Celda CSV segura: comillas dobles escapadas y protección contra inyección de fórmulas
 * (Excel y Google Sheets ejecutan celdas que empiezan por `=`, `+`, `-`, `@`, tab o CR).
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const GAP_CSV_HEADER = ['fecha', 'idioma', 'pregunta', 'tema_faltante', 'respuesta'] as const;

/** CSV con BOM UTF-8 (para que Excel muestre bien los acentos), ordenado por fecha. */
export function gapsToCsv(gaps: readonly KnowledgeGap[]): string {
  const rows = [...gaps]
    .sort((a, b) => a.ts.localeCompare(b.ts))
    .map((g) => [g.ts, g.lang, g.question, g.topic, g.answer].map(csvCell).join(','));
  return `\uFEFF${[GAP_CSV_HEADER.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`;
}
