import { Injectable } from '@angular/core';
import DOMPurify from 'dompurify';
import TurndownService from 'turndown';
import { isSafeLinkHref } from '../markdown/html-sanitizer';
import { isTsvTabularText, parseTsvToTable, serializeMarkdownTable } from '../markdown/table-model';

/**
 * Local-only Smart Clipboard service.
 * Converts untrusted HTML from clipboard into clean GFM Markdown after strict DOMPurify sanitization
 * (blocking scripts, forms, styles, and external images before Turndown ever inspects the DOM),
 * and converts TSV tabular text (e.g. from spreadsheets) into formatted GFM tables.
 */
@Injectable({ providedIn: 'root' })
export class ClipboardSmartService {
  private readonly turndown: TurndownService;

  constructor() {
    this.turndown = new TurndownService({
      headingStyle: 'atx',
      hr: '---',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
      emDelimiter: '*',
      strongDelimiter: '**',
    });

    this.registerGfmRules();
  }

  /**
   * Sanitizes untrusted HTML and converts it locally to GFM Markdown.
   * Zero external network requests; strips scripts, iframes, styles, and external images.
   */
  convertHtmlToMarkdown(rawHtml: string): string {
    if (!rawHtml.trim()) {
      return '';
    }

    // Strict pre-sanitization before parsing into a detached DOM
    const cleanHtml = DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: [
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'p',
        'br',
        'hr',
        'ul',
        'ol',
        'li',
        'blockquote',
        'pre',
        'code',
        'strong',
        'b',
        'em',
        'i',
        'del',
        's',
        'strike',
        'a',
        'table',
        'thead',
        'tbody',
        'tfoot',
        'tr',
        'th',
        'td',
        'input',
        'div',
        'span',
      ],
      ALLOWED_ATTR: ['href', 'title', 'class', 'type', 'checked'],
      FORBID_TAGS: [
        'script',
        'style',
        'iframe',
        'object',
        'embed',
        'form',
        'img',
        'picture',
        'video',
        'audio',
        'svg',
      ],
      FORBID_ATTR: ['style', 'src', 'srcset', 'onclick', 'onerror', 'onload'],
    });

    const markdown = this.turndown.turndown(cleanHtml);
    return markdown.replace(/\n{3,}/g, '\n\n').trim();
  }

  isTabularText(text: string): boolean {
    return isTsvTabularText(text);
  }

  convertTsvToMarkdown(tsvText: string): string | null {
    const parsed = parseTsvToTable(tsvText);
    if (!parsed) {
      return null;
    }
    return serializeMarkdownTable(parsed);
  }

  isBareMermaid(text: string): boolean {
    const source = text.trim();
    // Only recognize complete, multiline snippets with an explicit diagram declaration.
    // A Markdown document/fenced snippet must retain its original structure.
    return source.includes('\n') &&
      /^(?:(?:flowchart|graph)\s+(?:TB|TD|BT|RL|LR)\s*(?:\n|$)|(?:sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|gantt|pie(?:\s+showData)?|journey|mindmap|timeline|gitGraph|quadrantChart|xychart(?:-beta)?)\s*(?:\n|$))/.test(source) &&
      !/^(?:```|~~~|#\s)/m.test(source);
  }

  isInsideFencedBlock(precedingMarkdown: string): boolean {
    let opener: string | null = null;
    for (const line of precedingMarkdown.split(/\r?\n/)) {
      const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (!match) continue;
      if (opener === null) opener = match[1];
      else if (match[1][0] === opener[0] && match[1].length >= opener.length && !match[2].trim()) {
        opener = null;
      }
    }
    return opener !== null;
  }

  wrapAsCodeBlock(text: string, language = ''): string {
    const cleanLang = language.trim().replace(/[^a-zA-Z0-9_+-]/g, '');
    const fence = text.includes('```') ? '~~~~' : '```';
    return `${fence}${cleanLang}\n${text.replace(/\r\n/g, '\n')}\n${fence}`;
  }

  wrapSelectionWithUrl(selectedText: string, rawUrl: string): string | null {
    const trimmed = rawUrl.trim();
    if (!isSafeLinkHref(trimmed)) {
      return null;
    }
    const label = selectedText.trim() || trimmed;
    return `[${label}](${trimmed})`;
  }

  private registerGfmRules(): void {
    // Strikethrough
    this.turndown.addRule('gfmStrikethrough', {
      filter: ['del', 's'],
      replacement: (content) => (content.trim() ? `~~${content}~~` : ''),
    });

    // Safe links only
    this.turndown.addRule('safeLinks', {
      filter: (node) => node.nodeName === 'A',
      replacement: (content, node) => {
        const el = node as HTMLAnchorElement;
        const href = el.getAttribute('href') ?? '';
        if (!href || !isSafeLinkHref(href)) {
          return content;
        }
        return `[${content || href}](${href})`;
      },
    });

    // Task list checkboxes
    this.turndown.addRule('gfmTaskListItem', {
      filter: (node) =>
        node.nodeName === 'LI' &&
        node.querySelector('input[type="checkbox"]') !== null,
      replacement: (content, node) => {
        const checkbox = (node as HTMLElement).querySelector('input[type="checkbox"]') as HTMLInputElement | null;
        const checked = checkbox?.hasAttribute('checked') || checkbox?.checked;
        const clean = content.replace(/^\s+/, '').trim();
        return `- [${checked ? 'x' : ' '}] ${clean}\n`;
      },
    });

    // Fenced code blocks preserving language class if available
    this.turndown.addRule('gfmFencedCode', {
      filter: (node) => node.nodeName === 'PRE' && node.firstChild?.nodeName === 'CODE',
      replacement: (_content, node) => {
        const codeNode = node.firstChild as HTMLElement;
        const className = codeNode.getAttribute('class') ?? '';
        const langMatch = /language-([a-zA-Z0-9_+-]+)/.exec(className);
        const lang = langMatch ? langMatch[1] : '';
        const code = (codeNode.textContent ?? '').replace(/\n$/, '');
        return `\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n`;
      },
    });

    // GFM Tables
    this.turndown.addRule('gfmTable', {
      filter: 'table',
      replacement: (_content, node) => {
        const table = node as HTMLTableElement;
        const rows = Array.from(table.querySelectorAll('tr'));
        if (rows.length === 0) {
          return '';
        }
        const matrix = rows.map((tr) =>
          Array.from(tr.querySelectorAll('th, td')).map((cell) =>
            (cell.textContent ?? '').replace(/\s+/g, ' ').trim(),
          ),
        );
        const colCount = Math.max(...matrix.map((r) => r.length));
        if (colCount === 0) {
          return '';
        }
        const headers = Array.from({ length: colCount }, (_, i) => matrix[0][i] || `Columna ${i + 1}`);
        const body = matrix.slice(1).map((r) =>
          Array.from({ length: colCount }, (_, i) => r[i] ?? ''),
        );
        const alignments = Array.from({ length: colCount }, () => 'none' as const);
        return `\n\n${serializeMarkdownTable({ headers, alignments, rows: body })}\n\n`;
      },
    });
  }
}
