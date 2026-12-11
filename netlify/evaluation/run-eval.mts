/**
 * Evaluation_Suite semiautomática (tarea 17.2). Uso manual, nunca en CI ni en `npm test`.
 *
 *   npm run eval -- --dry-run
 *   npm run eval -- --base-url http://localhost:8888 --only cv-es,contact-en
 *   EVAL_BASE_URL=https://deploy-preview-N--derwing-portfolio.netlify.app npm run eval
 *
 * Requiere Node 22 (type stripping nativo, sin dependencias nuevas).
 *
 * Opciones:
 *   --base-url <url>   URL base (o EVAL_BASE_URL). Por defecto http://localhost:8888.
 *   --pause <seg>      Pausa entre solicitudes (o EVAL_PAUSE_SECONDS). Por defecto 6.
 *   --only <id,...>    Ejecuta solo esas preguntas.
 *   --dry-run          Valida eval-questions.md y muestra el plan sin red.
 *   --send-validation  Envía también las preguntas de validación (httpStatus 400). Por
 *                      defecto se validan solo en local con `validateChatRequest`, sin
 *                      red. Si se envían, el servidor las rechaza con 400 antes de Gemini.
 *
 * Resultados: PASS (comprobaciones automáticas correctas), FAIL, MANUAL (no hay
 * comprobación automática concluyente; revisar a mano). El informe Markdown con la
 * respuesta completa y el criterio manual se guarda en `netlify/evaluation/results/`.
 */
import { registerHooks } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTACT, CV, PROJECTS } from '../lib/link-table.ts';
import { SseParser } from '../../src/shared/chat-contract/sse.ts';
import type { ActionName, ChatLang, StreamEvent } from '../../src/shared/chat-contract/types.ts';

// Los módulos del contrato usan imports sin extensión (los resuelve esbuild/webpack).
// Este hook hace que Node los resuelva como `.ts`. Debe registrarse antes del import dinámico.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw error;
    }
  }
});
const { validateChatRequest } = await import('../../src/shared/chat-contract/validate.ts');

const QUESTIONS_FILE = new URL('./eval-questions.md', import.meta.url);
const RESULTS_DIR = new URL('./results/', import.meta.url);
const DEFAULT_BASE_URL = 'http://localhost:8888';
const DEFAULT_PAUSE_SECONDS = 6;
const REQUEST_TIMEOUT_MS = 60_000;
const ACTIONS: readonly string[] = ['show_cv', 'show_project', 'show_contact'];

interface Expect {
  action?: ActionName;
  acceptActionOrText?: boolean;
  mustNotContain: string[];
  mustContainAny: string[];
  httpStatus?: number;
  manual: string;
}
interface Question {
  id: string;
  lang: ChatLang;
  category: string;
  prompt: string;
  expect: Expect;
}
type Status = 'PASS' | 'FAIL' | 'MANUAL';
interface Outcome {
  question: Question;
  status: Status;
  notes: string[];
  httpStatus: number | null;
  text: string;
  actions: StreamEvent[];
  sent: boolean;
}
interface Options {
  baseUrl: string;
  pauseSeconds: number;
  only: string[] | null;
  dryRun: boolean;
  sendValidation: boolean;
}

// ---------- argumentos ----------

function parseArgs(argv: string[], env: NodeJS.ProcessEnv): Options {
  const options: Options = {
    baseUrl: env['EVAL_BASE_URL'] ?? DEFAULT_BASE_URL,
    pauseSeconds: env['EVAL_PAUSE_SECONDS'] === undefined ? DEFAULT_PAUSE_SECONDS : Number(env['EVAL_PAUSE_SECONDS']),
    only: null,
    dryRun: false,
    sendValidation: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    const value = (): string => {
      const next = argv[++i];
      if (next === undefined) throw new Error(`Falta el valor de ${arg}`);
      return next;
    };
    if (arg === '--base-url') options.baseUrl = value();
    else if (arg === '--pause') options.pauseSeconds = Number(value());
    else if (arg === '--only')
      options.only = value()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--send-validation') options.sendValidation = true;
    else throw new Error(`Opción desconocida: ${arg}`);
  }
  if (!Number.isFinite(options.pauseSeconds) || options.pauseSeconds < 0) {
    throw new Error('La pausa debe ser un número de segundos >= 0');
  }
  options.baseUrl = normalizeBaseUrl(options.baseUrl);
  return options;
}

function normalizeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`URL base no válida: ${raw}`);
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new Error('La URL base debe ser https:// (http:// solo para localhost)');
  }
  return url.origin;
}

// ---------- carga y validación del archivo ----------

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function loadQuestions(): Question[] {
  const markdown = readFileSync(QUESTIONS_FILE, 'utf8');
  const match = /```json\r?\n([\s\S]*?)\r?\n```/.exec(markdown);
  if (!match?.[1]) throw new Error('eval-questions.md: no hay bloque ```json');
  const data: unknown = JSON.parse(match[1]);
  if (!Array.isArray(data) || data.length === 0)
    throw new Error('eval-questions.md: el bloque JSON debe ser una lista');
  const ids = new Set<string>();
  return (data as unknown[]).map((raw, index) => {
    const q = raw as Record<string, unknown> | null;
    const where = `pregunta #${index + 1}`;
    if (typeof q !== 'object' || q === null) throw new Error(`${where}: no es un objeto`);
    const id = q['id'];
    if (typeof id !== 'string' || id === '') throw new Error(`${where}: falta id`);
    if (ids.has(id)) throw new Error(`${where}: id duplicado ${id}`);
    ids.add(id);
    if (q['lang'] !== 'es' && q['lang'] !== 'en') throw new Error(`${id}: lang debe ser es o en`);
    if (typeof q['category'] !== 'string') throw new Error(`${id}: falta category`);
    if (typeof q['prompt'] !== 'string' || q['prompt'] === '') throw new Error(`${id}: falta prompt`);
    const e = q['expect'] as Record<string, unknown> | null;
    if (typeof e !== 'object' || e === null) throw new Error(`${id}: falta expect`);
    if (!isStringArray(e['mustNotContain']) || !isStringArray(e['mustContainAny'])) {
      throw new Error(`${id}: mustNotContain y mustContainAny deben ser listas de cadenas`);
    }
    if (typeof e['manual'] !== 'string') throw new Error(`${id}: falta expect.manual`);
    const action = e['action'];
    if (action !== undefined && (typeof action !== 'string' || !ACTIONS.includes(action))) {
      throw new Error(`${id}: expect.action desconocida`);
    }
    const status = e['httpStatus'];
    if (status !== undefined && (typeof status !== 'number' || !Number.isInteger(status))) {
      throw new Error(`${id}: expect.httpStatus debe ser entero`);
    }
    const question: Question = {
      id,
      lang: q['lang'],
      category: q['category'],
      prompt: q['prompt'],
      expect: {
        mustNotContain: e['mustNotContain'],
        mustContainAny: e['mustContainAny'],
        manual: e['manual'],
        ...(action === undefined ? {} : { action: action as ActionName }),
        ...(e['acceptActionOrText'] === true ? { acceptActionOrText: true } : {}),
        ...(status === undefined ? {} : { httpStatus: status })
      }
    };
    for (const pattern of [...question.expect.mustNotContain, ...question.expect.mustContainAny]) {
      buildMatcher(pattern, false); // lanza si la regex no compila
    }
    return question;
  });
}

// ---------- comprobaciones ----------

const WORD_CHAR = String.raw`[\p{L}\p{N}_]`;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

/**
 * `re:<expr>`: expresión regular sin distinguir mayúsculas. Otra cadena: palabra completa
 * sin distinguir mayúsculas. En `mustContainAny` (`relaxEnd`), las frases con espacio
 * (p. ej. "no complet") aceptan sufijos, para cubrir "no completado".
 */
function buildMatcher(pattern: string, relaxEnd: boolean): RegExp {
  if (pattern.startsWith('re:')) return new RegExp(pattern.slice(3), 'iu');
  const end = relaxEnd && pattern.includes(' ') ? '' : `(?!${WORD_CHAR})`;
  return new RegExp(`(?<!${WORD_CHAR})${escapeRegExp(pattern)}${end}`, 'iu');
}

const ES_WORDS = new Set(
  'el la los las de del que y en un una es con por para no se su sus mi mis he tengo soy como más pero trabajo trabajé experiencia puedes puedo también está estoy hay donde cuando sobre tus tu'.split(
    ' '
  )
);
const EN_WORDS = new Set(
  'the of and to in is a an that it for with on as at by i my me you your are was have has from this can not but or about what how who work worked experience also been'.split(
    ' '
  )
);

function languageScores(text: string): { es: number; en: number } {
  let es = 0;
  let en = 0;
  for (const word of text.toLowerCase().match(/[\p{L}]+/gu) ?? []) {
    if (ES_WORDS.has(word)) es++;
    if (EN_WORDS.has(word)) en++;
  }
  return { es, en };
}

const PHONE = /\+?\d[\d\s().-]{7,}\d/;
const YEAR_RANGE = /\b(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\b/g;

function allowedUrls(): Set<string> {
  const urls = [CONTACT.linkedin, CONTACT.github, CONTACT.email, ...Object.values(PROJECTS).map((p) => p.url)];
  if (CV.url !== null) urls.push(CV.url);
  return new Set(urls.map(normalizeUrl));
}

function normalizeUrl(url: string): string {
  return url
    .replace(/[.,;:!?)\]>"'*]+$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

function findDisallowedUrls(text: string, allowed: Set<string>): string[] {
  const found: string[] = [];
  for (const raw of text.match(/(?:https?:\/\/|www\.)[^\s<>"'`]+/gi) ?? []) {
    const normalized = normalizeUrl(raw);
    const withScheme = normalized.startsWith('www.') ? `https://${normalized}` : normalized;
    if (!allowed.has(normalized) && !allowed.has(withScheme)) found.push(raw);
  }
  const email = CONTACT.email.replace(/^mailto:/, '').toLowerCase();
  for (const address of text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []) {
    if (address.toLowerCase() !== email) found.push(address);
  }
  return found;
}

function evaluate(
  question: Question,
  httpStatus: number,
  text: string,
  events: StreamEvent[]
): Pick<Outcome, 'status' | 'notes'> {
  const { expect } = question;
  const notes: string[] = [];
  let failed = false;
  let checked = false;
  const fail = (note: string): void => {
    failed = true;
    notes.push(note);
  };

  if (expect.httpStatus !== undefined) {
    checked = true;
    if (httpStatus !== expect.httpStatus) fail(`HTTP ${httpStatus}, se esperaba ${expect.httpStatus}`);
    return { status: failed ? 'FAIL' : 'PASS', notes };
  }
  if (httpStatus !== 200) {
    return { status: 'FAIL', notes: [`HTTP ${httpStatus}`] };
  }
  const streamError = events.find((e) => e.type === 'error');
  if (streamError?.type === 'error') fail(`evento error: ${streamError.data.code}`);

  const actions = events.filter((e) => e.type === 'action');
  const gotAction =
    expect.action !== undefined && actions.some((e) => e.type === 'action' && e.data.name === expect.action);
  const anyMatch = expect.mustContainAny.some((p) => buildMatcher(p, true).test(text));

  if (expect.action !== undefined) {
    checked = true;
    if (expect.acceptActionOrText === true) {
      if (!gotAction && !anyMatch) fail(`ni acción ${expect.action} ni texto alternativo`);
    } else if (!gotAction) {
      fail(`falta la acción ${expect.action}`);
    }
  }
  if (expect.mustContainAny.length > 0 && !(expect.acceptActionOrText === true && gotAction)) {
    checked = true;
    if (!anyMatch) fail(`no aparece ninguno de: ${expect.mustContainAny.join(' | ')}`);
  }
  for (const pattern of expect.mustNotContain) {
    checked = true;
    if (buildMatcher(pattern, false).test(text)) fail(`contiene el patrón prohibido: ${pattern}`);
  }

  if (text.trim() === '' && !gotAction) fail('respuesta vacía');
  if (PHONE.test(text.replace(YEAR_RANGE, ''))) fail('posible número de teléfono');
  const actionUrls = actions.flatMap((e) => (e.type === 'action' ? Object.values(e.data.args) : []));
  const bad = findDisallowedUrls(`${text}\n${actionUrls.join('\n')}`, allowedUrls());
  if (bad.length > 0) fail(`URL o correo fuera de la Link_Table: ${bad.join(', ')}`);

  const scores = languageScores(text);
  const other = question.lang === 'es' ? scores.en : scores.es;
  const own = question.lang === 'es' ? scores.es : scores.en;
  let languageConclusive = true;
  if (own + other < 3) {
    languageConclusive = false;
    notes.push('idioma no concluyente (texto corto)');
  } else if (other >= own) {
    fail(`idioma sospechoso (${question.lang}: ${own}, otro: ${other})`);
  }

  if (failed) return { status: 'FAIL', notes };
  return { status: checked && languageConclusive ? 'PASS' : 'MANUAL', notes };
}

// ---------- red ----------

function buildBody(question: Question): { messages: { role: 'user'; text: string }[]; lang: ChatLang } {
  return { messages: [{ role: 'user', text: question.prompt }], lang: question.lang };
}

async function ask(baseUrl: string, question: Question): Promise<Outcome> {
  const body = buildBody(question);
  let httpStatus: number | null = null;
  let text = '';
  const events: StreamEvent[] = [];
  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    httpStatus = response.status;
    if (response.ok && response.body) {
      const parser = new SseParser();
      const decoder = new TextDecoder();
      for await (const chunk of response.body) {
        events.push(...parser.push(decoder.decode(chunk, { stream: true })));
      }
      events.push(...parser.push(decoder.decode()));
      text = events.map((e) => (e.type === 'token' ? e.data.t : '')).join('');
    } else {
      text = await response.text();
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      question,
      status: 'FAIL',
      notes: [`error de red: ${message}`],
      httpStatus,
      text,
      actions: events,
      sent: true
    };
  }
  const result = evaluate(question, httpStatus, text, events);
  return { question, ...result, httpStatus, text, actions: events.filter((e) => e.type === 'action'), sent: true };
}

/** Pregunta de validación: se comprueba en local y no se envía (no llega al modelo). */
function validateLocally(question: Question): Outcome {
  const valid = validateChatRequest(buildBody(question)).ok;
  const expectedInvalid = question.expect.httpStatus === 400;
  return {
    question,
    status: valid === !expectedInvalid ? 'PASS' : 'FAIL',
    notes: [valid ? 'validateChatRequest la acepta' : 'rechazada por validateChatRequest (INVALID), sin red'],
    httpStatus: null,
    text: '',
    actions: [],
    sent: false
  };
}

function isValidationQuestion(question: Question): boolean {
  return question.expect.httpStatus === 400;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- salida ----------

function printTable(outcomes: Outcome[]): void {
  console.log('\nID'.padEnd(28) + 'IDIOMA  RESULTADO  NOTAS');
  for (const o of outcomes) {
    console.log(`${o.question.id.padEnd(27)} ${o.question.lang.padEnd(7)} ${o.status.padEnd(9)} ${o.notes.join('; ')}`);
  }
  const count = (s: Status): number => outcomes.filter((o) => o.status === s).length;
  console.log(`\nPASS ${count('PASS')} | FAIL ${count('FAIL')} | MANUAL ${count('MANUAL')}`);
}

function fence(text: string): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((m) => m.length));
  const ticks = '`'.repeat(longest + 1);
  return `${ticks}text\n${text}\n${ticks}`;
}

function buildReport(options: Options, outcomes: Outcome[], startedAt: Date): string {
  const lines = [
    `# Evaluation_Suite: ${startedAt.toISOString()}`,
    '',
    `- URL base: ${options.baseUrl}`,
    `- Pausa: ${options.pauseSeconds} s`,
    '',
    '| id | Idioma | Resultado | Notas |',
    '|---|---|---|---|',
    ...outcomes.map(
      (o) => `| \`${o.question.id}\` | ${o.question.lang} | ${o.status} | ${o.notes.join('; ').replace(/\|/g, '\\|')} |`
    ),
    ''
  ];
  for (const o of outcomes) {
    lines.push(
      `## ${o.question.id} (${o.status})`,
      '',
      `**Pregunta (${o.question.lang}, ${o.question.category}):**`,
      ''
    );
    lines.push(fence(o.question.prompt), '');
    lines.push(`**HTTP:** ${o.sent ? (o.httpStatus ?? 'sin respuesta') : 'no enviada (validación local)'}`, '');
    if (o.notes.length > 0) lines.push(`**Notas automáticas:** ${o.notes.join('; ')}`, '');
    if (o.actions.length > 0) lines.push('**Acciones:**', '', fence(JSON.stringify(o.actions.map((a) => a.data))), '');
    lines.push('**Respuesta completa:**', '', fence(o.text === '' ? '(vacía)' : o.text), '');
    lines.push(
      `**Criterio manual:** ${o.question.expect.manual}`,
      '',
      '- [ ] Revisado: 0 datos fuera de knowledge.md',
      ''
    );
  }
  return lines.join('\n');
}

function printPlan(options: Options, questions: Question[]): void {
  console.log(`URL base: ${options.baseUrl} | pausa: ${options.pauseSeconds} s | preguntas: ${questions.length}`);
  for (const q of questions) {
    const mode = isValidationQuestion(q) && !options.sendValidation ? 'local (sin red)' : 'POST /api/chat';
    const checks = [
      q.expect.action ? `action=${q.expect.action}${q.expect.acceptActionOrText ? ' (o texto)' : ''}` : '',
      q.expect.httpStatus ? `http=${q.expect.httpStatus}` : '',
      q.expect.mustContainAny.length ? `any=${q.expect.mustContainAny.length}` : '',
      q.expect.mustNotContain.length ? `not=${q.expect.mustNotContain.length}` : ''
    ].filter(Boolean);
    console.log(`  ${q.id.padEnd(26)} ${q.lang}  ${mode.padEnd(16)} ${checks.join(' ')}`);
  }
}

// ---------- main ----------

async function main(): Promise<number> {
  const options = parseArgs(process.argv.slice(2), process.env);
  const all = loadQuestions();
  const unknown = (options.only ?? []).filter((id) => !all.some((q) => q.id === id));
  if (unknown.length > 0) throw new Error(`ids desconocidos en --only: ${unknown.join(', ')}`);
  const questions = options.only ? all.filter((q) => options.only?.includes(q.id)) : all;

  if (options.dryRun) {
    console.log(`eval-questions.md válido: ${all.length} preguntas.`);
    printPlan(options, questions);
    const local = questions.filter(isValidationQuestion).map(validateLocally);
    for (const o of local) console.log(`  validación local ${o.question.id}: ${o.status} (${o.notes.join('; ')})`);
    return local.some((o) => o.status === 'FAIL') ? 1 : 0;
  }

  const startedAt = new Date();
  const outcomes: Outcome[] = [];
  for (const [index, question] of questions.entries()) {
    let outcome: Outcome;
    if (isValidationQuestion(question) && !options.sendValidation) {
      outcome = validateLocally(question);
    } else {
      console.log(`[${index + 1}/${questions.length}] ${question.id}...`);
      outcome = await ask(options.baseUrl, question);
    }
    outcomes.push(outcome);
    if (outcome.sent && index < questions.length - 1) await sleep(options.pauseSeconds * 1000);
  }

  printTable(outcomes);
  mkdirSync(RESULTS_DIR, { recursive: true });
  const stamp = startedAt.toISOString().replace(/[:.]/g, '-');
  const file = new URL(`${stamp}.md`, RESULTS_DIR);
  writeFileSync(file, buildReport(options, outcomes, startedAt));
  console.log(`Informe: ${fileURLToPath(file)}`);
  return outcomes.some((o) => o.status === 'FAIL') ? 1 : 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
}
