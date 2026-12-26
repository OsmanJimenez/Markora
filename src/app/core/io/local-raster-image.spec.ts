import { describe, expect, it } from 'vitest';
import { isSafeRasterDataUrl, MAX_RASTER_BYTES } from './local-raster-image';
import { MarkdownRenderService } from '../markdown/markdown-render.service';
import { sanitizeMarkdownHtml } from '../markdown/html-sanitizer';
import { analyzeMarkdownDiagnostics } from '../markdown/diagnostics.engine';
import { ClipboardSmartService } from './clipboard-smart.service';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAICAIAAAB/FOjAAAAAFklEQVR4nGPkSdnCQApgIkn1qAYiAQDKBwE0D0Y7nwAAAABJRU5ErkJggg==';
const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDg6KKK+/PhT//Z';
const WEBP =
  'data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAADwAQCdASoQAAgAAUAmJaACdLoB+AAGQgAA/vFNr/1BnxNnibPnt//PzO7cX85gAAA=';

describe('self-contained local raster attachments', () => {
  it('accepts only bounded PNG, JPEG, and WebP with consistent raster headers', () => {
    for (const raster of [PNG, JPEG, WEBP])
      expect(isSafeRasterDataUrl(raster)).toBe(true);
    for (const invalid of [
      'https://tracker.invalid/a.png',
      '/a.png',
      'blob:https://example.com/x',
      'data:image/svg+xml;base64,PHN2Zy8+',
      'data:image/png;base64,PHN2Zy8+',
      PNG.replace('image/png', 'image/jpeg'),
      PNG.replace(';base64', ';charset=utf-8;base64'),
      PNG + '%0a',
      PNG + '<<',
      'data:image/png;base64,' +
        'A'.repeat(Math.ceil(MAX_RASTER_BYTES / 3) * 4 + 64),
    ])
      expect(isSafeRasterDataUrl(invalid)).toBe(false);
    const huge = atob(PNG.split(',')[1])
      .split('')
      .map((c) => c.charCodeAt(0));
    huge[16] = 0x01; // Width becomes > 4096 px.
    expect(
      isSafeRasterDataUrl(
        'data:image/png;base64,' + btoa(String.fromCharCode(...huge)),
      ),
    ).toBe(false);
  });

  it('renders only validated raster images, preserves alt text, and never enables data links', () => {
    const renderer = new MarkdownRenderService();
    const html = renderer.render(
      [
        ...[PNG, JPEG, WEBP].map(
          (raster) => '![Diagrama sintético](' + raster + ')',
        ),
        '[not an image](' + PNG + ')',
        '![External](https://tracker.invalid/pixel.png)',
        '![Same origin](/tracker.png)',
        '![Wrong type](' + PNG.replace('image/png', 'image/jpeg') + ')',
        '<img src="' + PNG + '" onerror="bad()">',
      ].join('\n\n'),
    ).html;
    const box = document.createElement('div');
    box.innerHTML = html;
    const imgs = Array.from(box.querySelectorAll('img'));
    expect(imgs).toHaveLength(3);
    expect(imgs.map((img) => img.getAttribute('src'))).toEqual([
      PNG,
      JPEG,
      WEBP,
    ]);
    expect(
      imgs.every(
        (img) =>
          img.alt === 'Diagrama sintético' && !img.hasAttribute('onerror'),
      ),
    ).toBe(true);
    expect(box.querySelector('a[href^="data:"]')).toBeNull();
    expect(box.querySelectorAll('.mk-blocked-media')).toHaveLength(3);
  });

  it('retains only validated inline raster URLs through repeated sanitization', () => {
    const dirty =
      '<img src="' +
      PNG +
      '" alt="Diagrama" onerror="bad()" srcset="https://tracker.invalid/x" />' +
      '<img src="/tracker.png"><img src="https://tracker.invalid/pixel.png"><img src="data:image/png;base64,AAAA">' +
      '<a href="' +
      PNG +
      '" src="' +
      PNG +
      '">link</a>';
    const html = sanitizeMarkdownHtml(sanitizeMarkdownHtml(dirty));
    const box = document.createElement('div');
    box.innerHTML = html;
    expect(box.querySelectorAll('img')).toHaveLength(1);
    expect(box.querySelector('img')?.getAttribute('src')).toBe(PNG);
    expect(box.querySelector('img')?.hasAttribute('srcset')).toBe(false);
    expect(box.querySelector('img')?.hasAttribute('onerror')).toBe(false);
    expect(box.querySelector('a')?.hasAttribute('src')).toBe(false);
    expect(box.querySelector('a')?.hasAttribute('href')).toBe(false);
  });

  it('does not flag a valid raster as an unsafe link but still flags data hyperlinks', () => {
    expect(
      analyzeMarkdownDiagnostics('![Diagrama](' + PNG + ')').filter(
        (d) => d.ruleId === 'MK-SEC01',
      ),
    ).toHaveLength(0);
    expect(
      analyzeMarkdownDiagnostics('[Enlace](' + PNG + ')').filter(
        (d) => d.ruleId === 'MK-SEC01',
      ),
    ).toHaveLength(1);
  });

  it('recognizes only standalone multiline Mermaid source for smart paste', () => {
    const clipboard = new ClipboardSmartService();
    expect(clipboard.isInsideFencedBlock('~~~text\n```markdown\n~~~\n')).toBe(false);
    expect(clipboard.isInsideFencedBlock('~~~~text\n~~~\n')).toBe(true);
    expect(clipboard.isInsideFencedBlock('~~~text\n```markdown\n')).toBe(true);

    expect(clipboard.isBareMermaid('flowchart LR\n A --> B')).toBe(true);
    expect(clipboard.isBareMermaid('sequenceDiagram\n Alice->>Bob: Hola')).toBe(
      true,
    );
    expect(clipboard.isBareMermaid('stateDiagram-v2\n [*] --> Activo')).toBe(
      true,
    );
    expect(clipboard.isBareMermaid('pie recipe\n  Ingredients')).toBe(false);
    expect(clipboard.isBareMermaid('flowchart LR')).toBe(false);
    expect(clipboard.isBareMermaid('# Markdown\nflowchart LR\n A --> B')).toBe(
      false,
    );
    expect(
      clipboard.isBareMermaid('~~~mermaid\nflowchart LR\n A --> B\n~~~'),
    ).toBe(false);
  });
});
