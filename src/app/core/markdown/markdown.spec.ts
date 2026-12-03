import { describe, expect, it } from 'vitest';
import { findTaskLines, toggleTaskAtLine } from './checklist-transformer';
import { isSafeLinkHref, sanitizeMarkdownHtml } from './html-sanitizer';
import { MarkdownRenderService } from './markdown-render.service';
import { searchDocuments, splitHighlightSegments } from './search.engine';
import { MarkdownDocument } from '../models/markdown-document.model';

describe('MarkdownRenderService & security sanitization', () => {
  const service = new MarkdownRenderService();

  it('renders GitHub-quality Markdown features with line mapping and TOC', () => {
    const md = [
      '# Reporte Principal',
      '',
      '> [!WARNING]',
      '> Revisar manejo de cuotas.',
      '',
      '## Hallazgos',
      '',
      '| Col | Valor |',
      '| --- | --- |',
      '| A | ~~viejo~~ **nuevo** |',
      '',
      '- [ ] Revisar prueba',
      '- [x] Confirmar build',
      '',
      '```typescript',
      'const ok = true;',
      '```',
    ].join('\n');

    const result = service.render(md);
    expect(result.headings).toEqual([
      { id: 'reporte-principal', text: 'Reporte Principal', level: 1, line: 1, endLine: 17 },
      { id: 'hallazgos', text: 'Hallazgos', level: 2, line: 6, endLine: 17 },
    ]);
    expect(result.taskStats).toEqual({ completed: 1, total: 2 });
    expect(result.html).toContain('mk-alert--warning');
    expect(result.html).toContain('<table');
    expect(result.html).toContain('data-copy-code="true"');
    expect(result.html).toContain('data-task-line="12"');
    expect(result.html).toContain('data-task-line="13"');
  });

  it('blocks XSS scripts, iframes, forms, event handlers, and unsafe link protocols', () => {
    const malicious = [
      '<script>alert("xss")</script>',
      '<iframe src="https://evil.invalid/embed"></iframe>',
      '<form action="https://evil.invalid"><input type="text"></form>',
      '<a href="javascript:alert(1)" onclick="steal()">click</a>',
      '[bad link](javascript:alert(1))',
      '[data link](data:text/html,<script>alert(1)</script>)',
      '[good link](https://developer.mozilla.org)',
    ].join('\n\n');

    const result = service.render(malicious);
    const container = document.createElement('div');
    container.innerHTML = result.html;

    expect(container.querySelectorAll('script, iframe, form, img')).toHaveLength(0);
    const anchors = Array.from(container.querySelectorAll('a'));
    for (const anchor of anchors) {
      const href = anchor.getAttribute('href') ?? '';
      expect(href.toLowerCase()).not.toMatch(/^(javascript|data|vbscript):/);
      expect(anchor.hasAttribute('onclick')).toBe(false);
    }
    expect(result.html).toContain('href="https://developer.mozilla.org"');
    expect(result.html).toContain('rel="noopener noreferrer nofollow"');
  });

  it('blocks external images before the browser can request them', () => {
    const md = '![Tracking Pixel](https://tracker.invalid/pixel.png)';
    const result = service.render(md);
    expect(result.html).not.toContain('<img');
    expect(result.html).not.toContain('https://tracker.invalid');
    expect(result.html).toContain('mk-blocked-media');
  });

  it('validates link protocols strictly', () => {
    expect(isSafeLinkHref('https://example.com')).toBe(true);
    expect(isSafeLinkHref('mailto:dev@example.com')).toBe(true);
    expect(isSafeLinkHref('#hallazgos')).toBe(true);
    expect(isSafeLinkHref('javascript:alert(1)')).toBe(false);
    expect(isSafeLinkHref('vbscript:msgbox(1)')).toBe(false);
    expect(isSafeLinkHref('data:text/html,<h1>x</h1>')).toBe(false);
    expect(isSafeLinkHref('//evil.invalid/path')).toBe(false);
  });

  it('strips forbidden raw HTML even when sanitizeMarkdownHtml is called directly', () => {
    const dirty = '<img src="https://evil.invalid/x.png" onerror="alert(1)"><svg onload="alert(1)"></svg>';
    const clean = sanitizeMarkdownHtml(dirty);
    expect(clean).not.toContain('<img');
    expect(clean).not.toContain('<svg');
    expect(clean).not.toContain('onerror');
  });
});

describe('checklist-transformer', () => {
  it('toggles exact line in nested lists and duplicate lines without altering siblings', () => {
    const md = [
      '- [ ] Duplicado',
      '  - [ ] Subtarea',
      '- [ ] Duplicado',
      '```markdown',
      '- [ ] Dentro de bloque de código',
      '```',
    ].join('\n');

    expect(findTaskLines(md)).toEqual([
      { line: 1, checked: false },
      { line: 2, checked: false },
      { line: 3, checked: false },
    ]);

    // Toggle only line 3 (second duplicate)
    const afterLine3 = toggleTaskAtLine(md, 3, true);
    const lines = afterLine3.split('\n');
    expect(lines[0]).toBe('- [ ] Duplicado');
    expect(lines[1]).toBe('  - [ ] Subtarea');
    expect(lines[2]).toBe('- [x] Duplicado');
    expect(lines[4]).toBe('- [ ] Dentro de bloque de código');

    // Attempt to toggle inside fenced code block (line 5) -> must remain unchanged
    expect(toggleTaskAtLine(afterLine3, 5, true)).toBe(afterLine3);
  });
});

describe('search.engine', () => {
  const docs: MarkdownDocument[] = [
    {
      id: '1',
      title: 'Code Review Auth',
      content: '# Resumen\nValidar token en memoria\nSin persistencia externa',
      createdAt: 100,
      updatedAt: 200,
      expiresAt: 9999999999999,
    },
  ];

  it('finds matches in both title and content with accurate line numbers', () => {
    const matches = searchDocuments(docs, 'validar');
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({
      documentId: '1',
      line: 2,
      matchType: 'content',
    });

    const titleMatches = searchDocuments(docs, 'Auth');
    expect(titleMatches[0]?.matchType).toBe('title');
  });

  it('splits highlight segments safely without HTML injection', () => {
    const segments = splitHighlightSegments('Revisar <script> tag', 'script');
    expect(segments).toEqual([
      { text: 'Revisar <', highlighted: false },
      { text: 'script', highlighted: true },
      { text: '> tag', highlighted: false },
    ]);
  });
});
