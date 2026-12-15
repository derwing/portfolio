import { csvCell } from './gaps.ts';
import type { QuestionSample } from './samples.ts';
/**
 * Exportación de las muestras de preguntas (tienda `chat-samples`) a CSV con `npm run samples:export`.
 * Solo importa tipos y `gaps.ts` (sin código de ejecución) para cargarse con el type stripping de Node 22.
 */
export function isQuestionSample(value: unknown): value is QuestionSample {
  const v = value as Partial<Record<keyof QuestionSample, unknown>> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.ts === 'string' &&
    (v.lang === 'es' || v.lang === 'en') &&
    typeof v.text === 'string'
  );
}
export const SAMPLE_CSV_HEADER = ['fecha', 'idioma', 'pregunta'] as const;
/** CSV con BOM UTF-8, ordenado por fecha. Solo `ts`, `lang` y `text`: nunca IP, hash ni cabeceras. */
export function samplesToCsv(samples: readonly QuestionSample[]): string {
  const rows = [...samples]
    .sort((a, b) => a.ts.localeCompare(b.ts))
    .map((s) => [s.ts, s.lang, s.text].map(csvCell).join(','));
  return `\uFEFF${[SAMPLE_CSV_HEADER.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`;
}
