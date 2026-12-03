import { Injectable } from '@angular/core';
import { sanitizeMarkdownHtml } from '../markdown/html-sanitizer';

export function buildSafeFileName(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const base = cleaned || 'markora-documento';
  return base.toLowerCase().endsWith('.md') ? base : `${base}.md`;
}

@Injectable({ providedIn: 'root' })
export class FileExportService {
  /**
   * Triggers a local download of the current Markdown document.
   * Never overwrites the user's original file on disk automatically.
   */
  downloadMarkdown(title: string, content: string): string {
    const fileName = buildSafeFileName(title);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    try {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return fileName;
  }

  async copyMarkdown(content: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
      return;
    }
    this.fallbackCopyText(content);
  }

  /**
   * Copies rendered content as both sanitized HTML and plain text when supported.
   */
  async copyRenderedContent(sanitizedHtml: string, plainText: string): Promise<'rich' | 'plain'> {
    const safeHtml = sanitizeMarkdownHtml(sanitizedHtml);

    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.write &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        const htmlBlob = new Blob([safeHtml], { type: 'text/html' });
        const textBlob = new Blob([plainText], { type: 'text/plain' });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': htmlBlob,
            'text/plain': textBlob,
          }),
        ]);
        return 'rich';
      } catch {
        // Fallback to plain text if rich clipboard is blocked by browser permissions
      }
    }

    await this.copyMarkdown(plainText);
    return 'plain';
  }

  printDocument(): void {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  private fallbackCopyText(text: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}
