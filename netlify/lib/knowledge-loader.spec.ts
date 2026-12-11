import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONTEXT_BUDGET_CHARS,
  KNOWLEDGE_MAX_CHARS,
  KnowledgeLoadError,
  filterKnowledge,
  loadKnowledge,
  resetKnowledgeCache,
  resolveKnowledgePath
} from './knowledge-loader';
import { listPendingMarkers } from './knowledge-tools';

const REPO_ROOT = path.resolve(__dirname, '../..');
/** Cota realista de la System_Instruction mientras no exista system-instruction.ts. */
const SYSTEM_INSTRUCTION_MAX_CHARS = 6000;

function makeRoot(content?: string): string {
  const root = mkdtempSync(path.join(tmpdir(), 'knowledge-'));
  if (content !== undefined) {
    mkdirSync(path.join(root, 'src/resources'), { recursive: true });
    writeFileSync(path.join(root, 'src/resources/knowledge.md'), content);
  }
  return root;
}

describe('knowledge-loader sobre el archivo real', () => {
  let filtered: string;
  const originalRoot = process.env['LAMBDA_TASK_ROOT'];

  beforeEach(async () => {
    resetKnowledgeCache();
    delete process.env['LAMBDA_TASK_ROOT'];
    vi.spyOn(process, 'cwd').mockReturnValue(REPO_ROOT);
    filtered = await loadKnowledge();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetKnowledgeCache();
    if (originalRoot === undefined) {
      delete process.env['LAMBDA_TASK_ROOT'];
    } else {
      process.env['LAMBDA_TASK_ROOT'] = originalRoot;
    }
  });

  it('no contiene instrucciones de uso, discrepancias ni notas internas', () => {
    expect(filtered).not.toMatch(/Instrucciones de uso/i);
    expect(filtered).not.toMatch(/Discrepancias/i);
    expect(filtered).not.toMatch(/\[INTERNAL\]/i);
    expect(filtered).not.toMatch(/<!--\s*internal:/i);
    expect(filtered).not.toContain('Candidato natural');
  });

  it('conserva la sección de temas prohibidos y los Pending_Markers del cuerpo', () => {
    expect(filtered).toContain('## 11. Temas de los que el asistente no habla');
    expect(filtered).toContain('## 12. Cosas que el asistente NO debe afirmar');
    // Los marcadores pueden llevar texto (`[COMPLETAR: ...]`) y van desapareciendo según el dueño
    // completa el archivo: cada sección del cuerpo con pendientes debe conservarlos tras el filtro.
    const raw = readFileSync(path.join(REPO_ROOT, 'src/resources/knowledge.md'), 'utf8');
    const bodySections = new Set(
      listPendingMarkers(raw)
        .map((m) => m.section)
        .filter((section) => !/Discrepancias/i.test(section))
    );
    for (const section of bodySections) {
      const start = filtered.indexOf(section);
      expect(start, section).toBeGreaterThanOrEqual(0);
      const next = filtered.indexOf('\n## ', start + 1);
      const body = filtered.slice(start, next === -1 ? undefined : next);
      expect(body, section).toMatch(/\[(COMPLETAR|CONFIRMAR|DECIDIR)/);
    }
  });

  it('queda por debajo de KNOWLEDGE_MAX_CHARS', () => {
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.length).toBeLessThan(KNOWLEDGE_MAX_CHARS);
  });

  it('instrucción + conocimiento + 12 mensajes de 500 caracteres cabe en CONTEXT_BUDGET_CHARS', () => {
    const history = 12 * 500;
    const total = SYSTEM_INSTRUCTION_MAX_CHARS + filtered.length + history;
    expect(total).toBeLessThan(CONTEXT_BUDGET_CHARS);
  });

  it('es idempotente sobre el archivo real', () => {
    expect(filterKnowledge(filtered)).toBe(filtered);
  });
});

describe('loadKnowledge', () => {
  const originalRoot = process.env['LAMBDA_TASK_ROOT'];
  const roots: string[] = [];

  beforeEach(() => {
    resetKnowledgeCache();
    delete process.env['LAMBDA_TASK_ROOT'];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetKnowledgeCache();
    if (originalRoot === undefined) {
      delete process.env['LAMBDA_TASK_ROOT'];
    } else {
      process.env['LAMBDA_TASK_ROOT'] = originalRoot;
    }
    for (const root of roots.splice(0)) {
      rmSync(root, { recursive: true, force: true });
    }
  });

  function track(root: string): string {
    roots.push(root);
    return root;
  }

  it('resuelve la ruta con LAMBDA_TASK_ROOT cuando está definida', async () => {
    const root = track(makeRoot('# Título\n\nContenido desde LAMBDA\n'));
    process.env['LAMBDA_TASK_ROOT'] = root;
    expect(resolveKnowledgePath()).toBe(path.join(root, 'src/resources/knowledge.md'));
    await expect(loadKnowledge()).resolves.toContain('Contenido desde LAMBDA');
  });

  it('usa process.cwd() cuando no hay LAMBDA_TASK_ROOT', async () => {
    const root = track(makeRoot('# Título\n\nContenido desde CWD\n'));
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    expect(resolveKnowledgePath()).toBe(path.join(root, 'src/resources/knowledge.md'));
    await expect(loadKnowledge()).resolves.toContain('Contenido desde CWD');
  });

  it('cachea el resultado entre llamadas y resetKnowledgeCache lo invalida', async () => {
    const root = track(makeRoot('# Uno\n'));
    process.env['LAMBDA_TASK_ROOT'] = root;
    const first = await loadKnowledge();
    writeFileSync(path.join(root, 'src/resources/knowledge.md'), '# Dos\n');
    expect(await loadKnowledge()).toBe(first);
    resetKnowledgeCache();
    expect(await loadKnowledge()).toContain('# Dos');
  });

  it('si el archivo no existe lanza KnowledgeLoadError', async () => {
    process.env['LAMBDA_TASK_ROOT'] = track(makeRoot());
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = await loadKnowledge().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(KnowledgeLoadError);
    expect((error as Error).message).toBe('KNOWLEDGE_UNAVAILABLE');
  });

  it('si el contenido filtrado queda vacío lanza el error sin incluir el contenido', async () => {
    const secret = 'CONTENIDO-SECRETO-123';
    process.env['LAMBDA_TASK_ROOT'] = track(makeRoot(`<!-- internal: ${secret} -->\n`));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = await loadKnowledge().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(KnowledgeLoadError);
    expect((error as Error).message).not.toContain(secret);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(secret);
  });
});
