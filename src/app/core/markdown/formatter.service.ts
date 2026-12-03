import { Injectable } from '@angular/core';
import { replaceLineRange } from './document-transforms';
import { parseMarkdownTableAt, serializeMarkdownTable } from './table-model';

/**
 * Explicit, lazy-loaded Markdown formatter powered by Prettier Standalone.
 * Loaded on demand so it adds zero bytes to Markora's initial bundle.
 * Never runs automatically on save; caller dispatches changes as an undoable transaction.
 */
@Injectable({ providedIn: 'root' })
export class MarkdownFormatterService {
  async formatDocument(markdown: string): Promise<string> {
    if (!markdown.trim()) {
      return markdown;
    }
    const [prettier, markdownPlugin] = await Promise.all([
      import('prettier/standalone'),
      import('prettier/plugins/markdown'),
    ]);

    return prettier.format(markdown, {
      parser: 'markdown',
      plugins: [markdownPlugin.default ?? markdownPlugin],
      proseWrap: 'preserve',
      tabWidth: 2,
      singleQuote: false,
    });
  }

  formatTableAt(markdown: string, startLine: number, endLine: number): string {
    const parsed = parseMarkdownTableAt(markdown, startLine, endLine);
    if (!parsed) {
      return markdown;
    }
    return replaceLineRange(markdown, startLine, endLine, serializeMarkdownTable(parsed));
  }
}
