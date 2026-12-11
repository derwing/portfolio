import * as fc from 'fast-check';
import type { InlineNode, MarkdownNode } from '../models/chat-view.models';
import { parseMarkdown } from './markdown-parser';

function collectLinks(nodes: readonly InlineNode[]): string[] {
  return nodes.flatMap((n) =>
    n.kind === 'text' ? [] : n.kind === 'link' ? [n.href, ...collectLinks(n.children)] : collectLinks(n.children)
  );
}

function allLinks(ast: readonly MarkdownNode[]): string[] {
  return ast.flatMap((b) => (b.kind === 'paragraph' ? collectLinks(b.children) : b.items.flatMap(collectLinks)));
}

describe('parseMarkdown', () => {
  it('interpreta párrafos, énfasis y enlaces', () => {
    const ast = parseMarkdown('Hola **mundo** y *tú* [web](https://a.dev)');
    expect(ast).toEqual([
      {
        kind: 'paragraph',
        children: [
          { kind: 'text', value: 'Hola ' },
          { kind: 'strong', children: [{ kind: 'text', value: 'mundo' }] },
          { kind: 'text', value: ' y ' },
          { kind: 'em', children: [{ kind: 'text', value: 'tú' }] },
          { kind: 'text', value: ' ' },
          { kind: 'link', href: 'https://a.dev', children: [{ kind: 'text', value: 'web' }] }
        ]
      }
    ]);
  });

  it('interpreta listas ordenadas y no ordenadas', () => {
    const ast = parseMarkdown('- uno\n- dos\n\n1. a\n2. b');
    expect(ast.map((n) => n.kind)).toEqual(['list', 'list']);
    expect(ast[0]).toEqual(jasmine.objectContaining({ ordered: false }));
    expect(ast[1]).toEqual(jasmine.objectContaining({ ordered: true }));
  });

  it('deja como texto literal el Markdown incompleto del streaming', () => {
    for (const partial of ['**negri', '*cur', '[web](https://a.d', '[web](', '[web']) {
      expect(parseMarkdown(partial)).toEqual([{ kind: 'paragraph', children: [{ kind: 'text', value: partial }] }]);
    }
  });

  it('conserva el HTML como texto', () => {
    const ast = parseMarkdown('<img src=x onerror=alert(1)> <b>x</b>');
    expect(ast).toEqual([
      {
        kind: 'paragraph',
        children: [{ kind: 'text', value: '<img src=x onerror=alert(1)> <b>x</b>' }]
      }
    ]);
  });

  it('quita el enlace con esquema inseguro y deja su texto', () => {
    expect(parseMarkdown('[clic](javascript:alert)')).toEqual([
      { kind: 'paragraph', children: [{ kind: 'text', value: 'clic' }] }
    ]);
  });

  it('Property 7: todo enlace del AST es https: o mailto:', () => {
    const scheme = fc.constantFrom(
      'https://a.dev/x',
      'mailto:a@b.co',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,x',
      'http://a.dev',
      'HTTPS://a.dev',
      '/rel',
      'java\u0000script:x',
      ' https://a.dev'
    );
    const piece = fc.oneof(
      fc.string({ maxLength: 12 }),
      fc.constantFrom('**', '*', '[', ']', '(', ')', '\n', '- ', '1. ', '<script>', '\\'),
      fc.tuple(fc.string({ minLength: 1, maxLength: 6 }), scheme).map(([t, s]) => `[${t}](${s})`)
    );
    fc.assert(
      fc.property(fc.array(piece, { maxLength: 15 }), (parts) => {
        const hrefs = allLinks(parseMarkdown(parts.join('')));
        return hrefs.every((h) => h.startsWith('https://') || h.startsWith('mailto:'));
      }),
      { numRuns: 200 }
    );
  });
});
