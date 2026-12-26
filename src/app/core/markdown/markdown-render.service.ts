import { Injectable } from '@angular/core';
import hljs from 'highlight.js/lib/common';
import MarkdownIt from 'markdown-it';
import markdownItFootnote from 'markdown-it-footnote';
import type Token from 'markdown-it/lib/token.mjs';
import { DocumentHeading, SourceBlockRange } from '../models/markdown-document.model';
import { computeHeadingEndLines } from './document-transforms';
import { isSafeRasterDataUrl } from '../io/local-raster-image';
import { sanitizeMarkdownHtml } from './html-sanitizer';

export interface RenderedMarkdownResult {
  html: string;
  headings: DocumentHeading[];
  blocks: SourceBlockRange[];
  taskStats: { completed: number; total: number };
  hasMermaid: boolean;
}

type GitHubAlertType = 'note' | 'tip' | 'important' | 'warning' | 'caution';

const ALERT_LABELS: Record<GitHubAlertType, string> = {
  note: 'Nota',
  tip: 'Sugerencia',
  important: 'Importante',
  warning: 'Advertencia',
  caution: 'Precaución',
};

const ALERT_REGEX = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:\n|$)/i;
const TASK_PREFIX_REGEX = /^\[([ xX])\]\s+/;

function slugifyHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return slug || 'seccion';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderDiffCode(rawCode: string): string {
  return rawCode
    .split(/\r?\n/)
    .map((line) => {
      const escaped = escapeHtml(line);
      if (line.startsWith('+') && !line.startsWith('+++')) {
        return `<span class="mk-diff-line mk-diff-line--add">${escaped}</span>`;
      }
      if (line.startsWith('-') && !line.startsWith('---')) {
        return `<span class="mk-diff-line mk-diff-line--del">${escaped}</span>`;
      }
      if (line.startsWith('@@')) {
        return `<span class="mk-diff-line mk-diff-line--hunk">${escaped}</span>`;
      }
      return `<span class="mk-diff-line">${escaped}</span>`;
    })
    .join('\n');
}

@Injectable({ providedIn: 'root' })
export class MarkdownRenderService {
  private readonly md: MarkdownIt;

  constructor() {
    this.md = new MarkdownIt({
      html: false, // Strictly disable arbitrary raw HTML
      xhtmlOut: false,
      breaks: false,
      linkify: true,
      typographer: false,
    });

    this.md.use(markdownItFootnote);

    this.configureSecurityRules();
    this.configureLineMappingRules();
    this.configureCodeBlockRenderer();
    this.configureTaskListsPlugin();
    this.configureGitHubAlertsPlugin();
  }

  render(markdown: string): RenderedMarkdownResult {
    const rawHeadings: Omit<DocumentHeading, 'endLine'>[] = [];
    const blocks: SourceBlockRange[] = [];
    const slugCounts = new Map<string, number>();
    let taskCompleted = 0;
    let taskTotal = 0;
    let hasMermaid = false;

    const env = {
      headings: rawHeadings,
      blocks,
      slugCounts,
      onTask: (checked: boolean) => {
        taskTotal += 1;
        if (checked) {
          taskCompleted += 1;
        }
      },
      onMermaid: () => {
        hasMermaid = true;
      },
    };

    const source = markdown ?? '';
    const rawHtml = this.md.render(source, env);
    const html = sanitizeMarkdownHtml(rawHtml);
    const headings = computeHeadingEndLines(source, rawHeadings);

    return {
      html,
      headings,
      blocks,
      taskStats: { completed: taskCompleted, total: taskTotal },
      hasMermaid,
    };
  }

  private configureSecurityRules(): void {
    // Markdown-it normally accepts only a subset of raster data URLs. The sanitizer
    // still independently rejects data: links, and the renderer blocks remote images.
    const validateLink = this.md.validateLink;
    this.md.validateLink = (url) => validateLink(url) || isSafeRasterDataUrl(url);
    this.md.renderer.rules.image = (tokens, idx) => {
      const token = tokens[idx];
      const alt = escapeHtml(token.content || 'Imagen');
      const src = token.attrGet('src') ?? '';
      if (isSafeRasterDataUrl(src)) {
        return `<img class="mk-local-image" alt="${alt}" src="${src}" decoding="async">`;
      }
      return `<span class="mk-blocked-media" title="Imagen externa bloqueada por política local-first">[Imagen bloqueada: ${alt}]</span>`;
    };
  }

  private configureLineMappingRules(): void {
    const blockTypeMap: Record<string, SourceBlockRange['type']> = {
      paragraph_open: 'paragraph',
      bullet_list_open: 'list',
      ordered_list_open: 'list',
      blockquote_open: 'blockquote',
      table_open: 'table',
      hr: 'hr',
    };

    const mappedTokens = [
      'paragraph_open',
      'bullet_list_open',
      'ordered_list_open',
      'list_item_open',
      'blockquote_open',
      'table_open',
      'tr_open',
      'hr',
    ];

    for (const ruleName of mappedTokens) {
      const defaultRule =
        this.md.renderer.rules[ruleName] ??
        ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

      this.md.renderer.rules[ruleName] = (tokens, idx, options, env, self) => {
        const token = tokens[idx];
        if (token.map && token.map.length >= 2) {
          const startLine = token.map[0] + 1;
          const endLine = Math.max(startLine, token.map[1]);
          token.attrSet('data-source-line', String(startLine));
          token.attrSet('data-source-line-end', String(endLine));

          const blockType = blockTypeMap[ruleName];
          if (blockType && token.level === 0) {
            token.attrSet('data-block-type', blockType);
            env?.blocks?.push({
              id: `${blockType}:${startLine}:${endLine}`,
              type: blockType,
              startLine,
              endLine,
              label: blockType,
            });
          }
        }
        return defaultRule(tokens, idx, options, env, self);
      };
    }

    // Heading rule: inject source line + end line + deterministic unique ID + collect TOC entry
    const defaultHeadingOpen =
      this.md.renderer.rules['heading_open'] ??
      ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

    this.md.renderer.rules['heading_open'] = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      const inlineToken = tokens[idx + 1];
      const text = inlineToken?.content?.trim() ?? '';
      const level = Number(token.tag.slice(1)) || 1;
      const startLine = token.map ? token.map[0] + 1 : 1;
      const endLine = token.map && token.map.length >= 2 ? Math.max(startLine, token.map[1]) : startLine;

      if (env && env.slugCounts && env.headings) {
        const baseSlug = slugifyHeading(text);
        const count = (env.slugCounts.get(baseSlug) ?? 0) + 1;
        env.slugCounts.set(baseSlug, count);
        const id = count === 1 ? baseSlug : `${baseSlug}-${count}`;
        token.attrSet('id', id);
        env.headings.push({ id, text: text || `Sección ${startLine}`, level, line: startLine });
      }

      if (token.level === 0 && env?.blocks) {
        env.blocks.push({
          id: `heading:${startLine}:${endLine}`,
          type: 'heading',
          startLine,
          endLine,
          label: text || `H${level}`,
        });
      }

      token.attrSet('data-source-line', String(startLine));
      token.attrSet('data-source-line-end', String(endLine));
      token.attrSet('data-block-type', 'heading');
      return defaultHeadingOpen(tokens, idx, options, env, self);
    };
  }

  private configureCodeBlockRenderer(): void {
    this.md.renderer.rules.fence = (tokens, idx, _options, env) => {
      const token = tokens[idx];
      const info = token.info ? token.info.trim().split(/\s+/)[0].toLowerCase() : '';
      const startLine = token.map ? token.map[0] + 1 : 1;
      const endLine = token.map && token.map.length >= 2 ? Math.max(startLine, token.map[1]) : startLine;
      const rawCode = token.content;

      // Dedicated Mermaid diagram container (lazily rendered in PreviewComponent)
      if (info === 'mermaid') {
        env?.onMermaid?.();
        env?.blocks?.push({
          id: `mermaid:${startLine}:${endLine}`,
          type: 'mermaid',
          startLine,
          endLine,
          label: 'Diagrama Mermaid',
          language: 'mermaid',
        });

        const escapedCode = escapeHtml(rawCode);
        return (
          `<div class="mk-mermaid-block" data-mermaid-block="true" data-block-type="mermaid" data-source-line="${startLine}" data-source-line-end="${endLine}">` +
          `<div class="mk-code-header">` +
          `<span class="mk-code-lang">mermaid</span>` +
          `<div class="mk-code-actions">` +
          `<button type="button" class="mk-code-copy-btn" data-mermaid-toggle="true" aria-label="Alternar vista de código Mermaid">Ver código</button>` +
          `<button type="button" class="mk-code-copy-btn" data-mermaid-zoom="true" aria-label="Ampliar diagrama Mermaid">Ampliar</button>` +
          `<button type="button" class="mk-code-copy-btn" data-mermaid-copy="true" aria-label="Copiar código Mermaid">Copiar</button>` +
          `</div>` +
          `</div>` +
          `<div class="mk-mermaid-canvas" aria-label="Diagrama Mermaid renderizado">Renderizando diagrama…</div>` +
          `<pre class="mk-mermaid-source"><code class="hljs language-mermaid">${escapedCode}</code></pre>` +
          `</div>\n`
        );
      }

      env?.blocks?.push({
        id: `code:${startLine}:${endLine}`,
        type: 'code',
        startLine,
        endLine,
        label: info || 'código',
        language: info || 'text',
      });

      let highlighted: string;
      const langLabel = info || 'texto';

      if (info === 'diff') {
        highlighted = renderDiffCode(rawCode);
      } else if (info && hljs.getLanguage(info)) {
        try {
          highlighted = hljs.highlight(rawCode, { language: info, ignoreIllegals: true }).value;
        } catch {
          highlighted = escapeHtml(rawCode);
        }
      } else {
        highlighted = escapeHtml(rawCode);
      }

      const safeLang = escapeHtml(langLabel);
      return (
        `<div class="mk-code-block" data-block-type="code" data-source-line="${startLine}" data-source-line-end="${endLine}" data-code-lang="${safeLang}">` +
        `<div class="mk-code-header">` +
        `<span class="mk-code-lang">${safeLang}</span>` +
        `<button type="button" class="mk-code-copy-btn" data-copy-code="true" aria-label="Copiar bloque de código">Copiar</button>` +
        `</div>` +
        `<pre><code class="hljs language-${safeLang}">${highlighted}</code></pre>` +
        `</div>\n`
      );
    };
  }

  private configureTaskListsPlugin(): void {
    this.md.core.ruler.after('inline', 'mk_task_lists', (state) => {
      const tokens = state.tokens;
      for (let i = 2; i < tokens.length; i++) {
        const token = tokens[i];
        if (
          token.type === 'inline' &&
          tokens[i - 1].type === 'paragraph_open' &&
          tokens[i - 2].type === 'list_item_open'
        ) {
          const match = TASK_PREFIX_REGEX.exec(token.content);
          if (!match) {
            continue;
          }
          const checked = match[1].toLowerCase() === 'x';
          const listItemToken = tokens[i - 2];
          const sourceLine = (listItemToken.map ? listItemToken.map[0] : token.map?.[0] ?? 0) + 1;

          listItemToken.attrJoin('class', 'mk-task-item');
          if (checked) {
            listItemToken.attrJoin('class', 'mk-task-item--done');
          }

          if (token.children && token.children.length > 0 && token.children[0].type === 'text') {
            token.children[0].content = token.children[0].content.replace(TASK_PREFIX_REGEX, '');
          }
          token.content = token.content.replace(TASK_PREFIX_REGEX, '');

          const checkboxToken = new state.Token('mk_task_checkbox', '', 0);
          checkboxToken.meta = { checked, sourceLine };
          token.children = [checkboxToken, ...(token.children ?? [])];

          if (state.env?.onTask) {
            state.env.onTask(checked);
          }
        }
      }
    });

    this.md.renderer.rules['mk_task_checkbox'] = (tokens, idx) => {
      const meta = tokens[idx].meta as { checked: boolean; sourceLine: number };
      const checkedAttr = meta.checked ? ' checked' : '';
      return `<input type="checkbox" class="mk-task-checkbox" data-task-line="${meta.sourceLine}"${checkedAttr} aria-label="Tarea en línea ${meta.sourceLine}" /> `;
    };
  }

  private configureGitHubAlertsPlugin(): void {
    this.md.core.ruler.after('block', 'mk_github_alerts', (state) => {
      const tokens = state.tokens;
      for (let i = 0; i < tokens.length - 3; i++) {
        if (
          tokens[i].type === 'blockquote_open' &&
          tokens[i + 1].type === 'paragraph_open' &&
          tokens[i + 2].type === 'inline'
        ) {
          const inlineToken = tokens[i + 2];
          const match = ALERT_REGEX.exec(inlineToken.content);
          if (!match) {
            continue;
          }

          const alertType = match[1].toLowerCase() as GitHubAlertType;
          const openToken = tokens[i];
          openToken.type = 'mk_alert_open';
          openToken.tag = 'div';
          openToken.meta = { alertType };
          openToken.attrSet('class', `mk-alert mk-alert--${alertType}`);
          openToken.attrSet('data-alert-type', alertType);
          openToken.attrSet('data-block-type', 'alert');

          inlineToken.content = inlineToken.content.replace(ALERT_REGEX, '').trimStart();

          let depth = 1;
          for (let j = i + 1; j < tokens.length; j++) {
            if (tokens[j].type === 'blockquote_open' || tokens[j].type === 'mk_alert_open') {
              depth += 1;
            } else if (tokens[j].type === 'blockquote_close') {
              depth -= 1;
              if (depth === 0) {
                tokens[j].type = 'mk_alert_close';
                tokens[j].tag = 'div';
                break;
              }
            }
          }
        }
      }
    });

    this.md.renderer.rules['mk_alert_open'] = (tokens: Token[], idx: number, _options, env) => {
      const token = tokens[idx];
      const alertType = (token.meta?.alertType as GitHubAlertType) ?? 'note';
      const label = ALERT_LABELS[alertType];
      const startLine = token.map ? token.map[0] + 1 : 1;
      const endLine = token.map && token.map.length >= 2 ? Math.max(startLine, token.map[1]) : startLine;
      if (token.level === 0 && env?.blocks) {
        env.blocks.push({
          id: `alert:${startLine}:${endLine}`,
          type: 'alert',
          startLine,
          endLine,
          label: `Alerta ${label}`,
        });
      }
      return (
        `<div class="mk-alert mk-alert--${alertType}" data-block-type="alert" data-alert-type="${alertType}" data-source-line="${startLine}" data-source-line-end="${endLine}">` +
        `<div class="mk-alert-title">${label}</div>`
      );
    };

    this.md.renderer.rules['mk_alert_close'] = () => '</div>\n';
  }
}
