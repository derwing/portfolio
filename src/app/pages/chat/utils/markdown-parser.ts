import type { InlineNode, MarkdownNode } from '../models/chat-view.models';
import { sanitizeLinkHref } from './link-sanitizer';

/**
 * Parser mínimo de Markdown a AST (párrafos, listas, **negrita**, *cursiva* y
 * [enlaces](https://...)). Es tolerante al texto incompleto del streaming: los
 * marcadores sin cerrar quedan como texto literal. Nunca produce HTML: cualquier
 * etiqueta del texto se conserva como texto literal.
 */

const MAX_INLINE_DEPTH = 6;
const LIST_ITEM = /^ {0,3}([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const ESCAPABLE = '\\*[]()';

export function parseMarkdown(source: string): MarkdownNode[] {
  const nodes: MarkdownNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: InlineNode[][] } | null = null;

  const flushParagraph = (): void => {
    if (paragraph.length > 0) {
      nodes.push({ kind: 'paragraph', children: parseInline(paragraph.join(' ')) });
      paragraph = [];
    }
  };
  const flushList = (): void => {
    if (list !== null) {
      nodes.push({ kind: 'list', ordered: list.ordered, items: list.items });
      list = null;
    }
  };

  for (const rawLine of source.split(/\r\n|\r|\n/)) {
    const line = rawLine.trimEnd();
    if (line.trim() === '') {
      flushParagraph();
      flushList();
      continue;
    }
    const match = LIST_ITEM.exec(line);
    if (match !== null) {
      const marker = match[1] ?? '';
      const content = (match[2] ?? '').trim();
      const ordered = /^\d/.test(marker);
      flushParagraph();
      if (list !== null && list.ordered !== ordered) {
        flushList();
      }
      if (content !== '') {
        list ??= { ordered, items: [] };
        list.items.push(parseInline(content));
      }
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  return nodes;
}

function parseInline(input: string, depth = 0, allowLinks = true): InlineNode[] {
  const out: InlineNode[] = [];
  let buffer = '';
  const pushText = (value: string): void => {
    buffer += value;
  };
  const flush = (): void => {
    if (buffer !== '') {
      out.push({ kind: 'text', value: buffer });
      buffer = '';
    }
  };
  const canNest = depth < MAX_INLINE_DEPTH;

  let i = 0;
  while (i < input.length) {
    const ch = input.charAt(i);

    if (ch === '\\' && i + 1 < input.length && ESCAPABLE.includes(input.charAt(i + 1))) {
      pushText(input.charAt(i + 1));
      i += 2;
      continue;
    }

    if (canNest && ch === '*') {
      const isStrong = input.startsWith('**', i);
      const marker = isStrong ? '**' : '*';
      const close = findClosing(input, i + marker.length, marker);
      if (close !== -1) {
        flush();
        const children = parseInline(input.slice(i + marker.length, close), depth + 1, allowLinks);
        out.push({ kind: isStrong ? 'strong' : 'em', children });
        i = close + marker.length;
        continue;
      }
    }

    if (canNest && allowLinks && ch === '[') {
      const link = matchLink(input, i);
      if (link !== null) {
        flush();
        const children = parseInline(link.label, depth + 1, false);
        const safe = sanitizeLinkHref(link.href);
        if (safe !== null) {
          out.push({ kind: 'link', href: safe, children });
        } else {
          out.push(...children);
        }
        i = link.end;
        continue;
      }
    }

    pushText(ch);
    i += 1;
  }
  flush();
  return mergeText(out);
}

/** Busca el cierre del marcador; el contenido no puede estar vacío ni tocar espacios en los bordes. */
function findClosing(input: string, from: number, marker: '*' | '**'): number {
  const first = input.charAt(from);
  if (first === '' || /\s/.test(first)) {
    return -1;
  }
  let j = from;
  while (j < input.length) {
    if (input.charAt(j) === '\\') {
      j += 2;
      continue;
    }
    if (marker === '**') {
      if (input.startsWith('**', j)) {
        return j > from && !/\s/.test(input.charAt(j - 1)) ? j : -1;
      }
    } else if (input.charAt(j) === '*') {
      if (input.charAt(j + 1) === '*') {
        j += 2;
        continue;
      }
      return j > from && !/\s/.test(input.charAt(j - 1)) ? j : -1;
    }
    j += 1;
  }
  return -1;
}

function matchLink(input: string, start: number): { label: string; href: string; end: number } | null {
  const labelEnd = input.indexOf(']', start + 1);
  if (labelEnd === -1 || input.charAt(labelEnd + 1) !== '(') {
    return null;
  }
  const hrefEnd = input.indexOf(')', labelEnd + 2);
  if (hrefEnd === -1) {
    return null;
  }
  const label = input.slice(start + 1, labelEnd);
  if (label === '') {
    return null;
  }
  return { label, href: input.slice(labelEnd + 2, hrefEnd), end: hrefEnd + 1 };
}

function mergeText(nodes: InlineNode[]): InlineNode[] {
  const merged: InlineNode[] = [];
  for (const node of nodes) {
    const last = merged[merged.length - 1];
    if (node.kind === 'text' && last?.kind === 'text') {
      merged[merged.length - 1] = { kind: 'text', value: last.value + node.value };
    } else {
      merged.push(node);
    }
  }
  return merged;
}
