import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ARCHITECTURE_PATH, CONTACT, CV_PATH, LEARNING, PROJECTS, resolveToolCall } from './link-table';

const NUM_RUNS = 100;
const DECLARED = [
  'show_cv',
  'show_project',
  'show_contact',
  'show_learning',
  'show_recommendations',
  'show_architecture'
];
const PROJECT_IDS = Object.keys(PROJECTS);
const TABLE_URLS = new Set<string>([
  ...Object.values(PROJECTS).map((p) => p.url),
  CV_PATH,
  ARCHITECTURE_PATH,
  CONTACT.email,
  CONTACT.linkedin,
  CONTACT.github,
  LEARNING.codingChallenges,
  LEARNING.hackerrank
]);

const urlLike = fc.oneof(
  fc.webUrl(),
  fc.constantFrom(
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'http://evil.example/x',
    'file:///etc/passwd'
  ),
  fc.string()
);

const argsWithUrls = fc.record(
  { url: urlLike, href: urlLike, link: urlLike, extra: fc.anything() },
  { requiredKeys: [] }
);

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

describe('Property 8: las tool calls se resuelven solo desde la Link_Table', () => {
  // Feature: portfolio-ai-assistant, Property 8
  // **Validates: Requirements 10.2, 10.4, 10.5, 10.6, 10.13**

  it('nombres de función no declarados devuelven null', () => {
    fc.assert(
      fc.property(
        fc.string().filter((n) => !DECLARED.includes(n)),
        fc.anything(),
        (name, args) => {
          expect(resolveToolCall(name, args)).toBeNull();
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  it('ids de proyecto ausentes de la tabla devuelven null', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string().filter((id) => !PROJECT_IDS.includes(id)),
          fc.constantFrom('__proto__', 'constructor', 'toString', 'hasOwnProperty'),
          fc.anything().filter((v) => typeof v !== 'string')
        ),
        argsWithUrls,
        (id, extra) => {
          expect(resolveToolCall('show_project', { ...extra, id })).toBeNull();
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  it('show_project sin objeto de argumentos válido devuelve null', () => {
    for (const args of [null, undefined, {}, 'aidpass-web', 42, []]) {
      expect(resolveToolCall('show_project', args)).toBeNull();
    }
  });

  it('las URLs de los argumentos nunca aparecen en el resultado', () => {
    fc.assert(
      fc.property(fc.constantFrom(...DECLARED), fc.constantFrom(...PROJECT_IDS), argsWithUrls, (name, id, extra) => {
        const result = resolveToolCall(name, { ...extra, id });
        if (result === null) return;
        for (const s of collectStrings(result.args)) {
          if (s === id && name === 'show_project') continue;
          expect(TABLE_URLS.has(s)).toBe(true);
        }
        const injected = [extra.url, extra.href, extra.link].filter(
          (u): u is string => typeof u === 'string' && u !== id && !TABLE_URLS.has(u)
        );
        const flat = JSON.stringify(result);
        for (const u of injected) {
          if (u.length > 0) expect(collectStrings(result)).not.toContain(u);
        }
        expect(flat.length).toBeGreaterThan(0);
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('show_project devuelve la URL de la tabla para ese id', () => {
    fc.assert(
      fc.property(fc.constantFrom(...PROJECT_IDS), argsWithUrls, (id, extra) => {
        const result = resolveToolCall('show_project', { ...extra, id });
        const expected = PROJECTS[id as keyof typeof PROJECTS].url;
        expect(result).toEqual({ name: 'show_project', args: { id, url: expected } });
      }),
      { numRuns: NUM_RUNS }
    );
  });

  it('show_cv devuelve siempre la ruta del CV de la tabla e ignora las URLs de los argumentos', () => {
    fc.assert(
      fc.property(argsWithUrls, (args) => {
        expect(resolveToolCall('show_cv', args)).toEqual({ name: 'show_cv', args: { url: CV_PATH } });
      }),
      { numRuns: NUM_RUNS }
    );
  });
  it('show_learning devuelve solo los perfiles de la tabla e ignora args', () => {
    fc.assert(
      fc.property(fc.anything(), (args) => {
        const result = resolveToolCall('show_learning', args);
        expect(result).toEqual({
          name: 'show_learning',
          args: { codingChallenges: LEARNING.codingChallenges, hackerrank: LEARNING.hackerrank }
        });
        expect(LEARNING.codingChallenges.startsWith('https://')).toBe(true);
        expect(LEARNING.hackerrank.startsWith('https://')).toBe(true);
      }),
      { numRuns: NUM_RUNS }
    );
  });
  it('show_recommendations no lleva datos del modelo', () => {
    fc.assert(
      fc.property(fc.anything(), (args) => {
        expect(resolveToolCall('show_recommendations', args)).toEqual({ name: 'show_recommendations', args: {} });
      }),
      { numRuns: NUM_RUNS }
    );
  });
  it('show_architecture devuelve siempre la ruta de la tabla e ignora las URLs de los argumentos', () => {
    fc.assert(
      fc.property(argsWithUrls, (args) => {
        expect(resolveToolCall('show_architecture', args)).toEqual({
          name: 'show_architecture',
          args: { url: ARCHITECTURE_PATH }
        });
      }),
      { numRuns: NUM_RUNS }
    );
  });
  it('show_contact devuelve solo correo, LinkedIn y GitHub de la tabla', () => {
    fc.assert(
      fc.property(fc.anything(), (args) => {
        const result = resolveToolCall('show_contact', args);
        expect(result).toEqual({
          name: 'show_contact',
          args: { email: CONTACT.email, linkedin: CONTACT.linkedin, github: CONTACT.github }
        });
        expect(Object.keys(result!.args).sort()).toEqual(['email', 'github', 'linkedin']);
      }),
      { numRuns: NUM_RUNS }
    );
  });
});
