import DOMPurify from 'dompurify';
import { isSafeRasterDataUrl } from '../io/local-raster-image';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

const ALLOWED_TAGS = [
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
  'a',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'div',
  'span',
  'section',
  'input',
  'button',
  'mark',
  'sup',
  'sub',
  'img',
];

const ALLOWED_ATTR = [
  'class',
  'id',
  'href',
  'src',
  'alt',
  'decoding',
  'title',
  'rel',
  'target',
  'type',
  'checked',
  'disabled',
  'aria-label',
  'aria-hidden',
  'role',
  'colspan',
  'rowspan',
  'align',
  'data-source-line',
  'data-source-line-end',
  'data-block-type',
  'data-task-line',
  'data-code-lang',
  'data-copy-code',
  'data-alert-type',
  'data-mermaid-block',
  'data-mermaid-toggle',
  'data-mermaid-zoom',
  'data-mermaid-copy',
  'data-block-action',
];

let hooksRegistered = false;

/**
 * Validates that a URL uses an explicit safe protocol (http, https, mailto) or is a hash anchor.
 * Rejects javascript:, vbscript:, data:, file:, protocol-relative //, and control characters.
 */
export function isSafeLinkHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith('#')) {
    return /^#[a-zA-Z0-9\-_:.]+$/.test(trimmed);
  }
  if (trimmed.startsWith('//')) {
    return false;
  }
  const cleaned = trimmed.replace(/[\u0000-\u001F\u007F]/g, '');
  try {
    const parsed = new URL(cleaned);
    return ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

function ensureHooks(): void {
  if (hooksRegistered) {
    return;
  }
  hooksRegistered = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (!isSafeLinkHref(href)) {
        node.removeAttribute('href');
        node.removeAttribute('target');
        node.removeAttribute('rel');
      } else if (!href.trim().startsWith('#')) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      } else {
        node.removeAttribute('target');
        node.removeAttribute('rel');
      }
    }

    // The only media exception is a validated, self-contained raster. Never load URLs.
    if (node.tagName === 'IMG' && !isSafeRasterDataUrl(node.getAttribute('src') ?? '')) {
      node.parentNode?.removeChild(node);
    } else if (node.tagName !== 'IMG') {
      node.removeAttribute('src');
    }

    if (node.tagName === 'INPUT') {
      const inputType = node.getAttribute('type');
      if (inputType !== 'checkbox' || !node.hasAttribute('data-task-line')) {
        node.parentNode?.removeChild(node);
      }
    }

    if (node.tagName === 'BUTTON') {
      const allowedBtn =
        node.hasAttribute('data-copy-code') ||
        node.hasAttribute('data-mermaid-toggle') ||
        node.hasAttribute('data-mermaid-zoom') ||
        node.hasAttribute('data-mermaid-copy') ||
        node.hasAttribute('data-block-action');
      if (!allowedBtn) {
        node.parentNode?.removeChild(node);
      } else {
        node.setAttribute('type', 'button');
      }
    }
  });
}

/**
 * Sanitizes HTML produced by Markdown-it using a strict allowlist.
 * Blocks scripts, iframes, forms, external images/media, event handlers, and unsafe URLs.
 */
export function sanitizeMarkdownHtml(rawHtml: string): string {
  ensureHooks();
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS: [
      'script',
      'style',
      'iframe',
      'object',
      'embed',
      'form',
      'textarea',
      'select',
      'picture',
      'source',
      'video',
      'audio',
      'svg',
      'math',
      'link',
      'meta',
      'base',
    ],
    FORBID_ATTR: [
      'style',
      'srcset',
      'action',
      'formaction',
      'xlink:href',
      'onerror',
      'onload',
      'onclick',
    ],
    ALLOW_DATA_ATTR: false,
    RETURN_TRUSTED_TYPE: false,
  });
}
