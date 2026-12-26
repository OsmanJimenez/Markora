import { Injectable } from '@angular/core';
import DOMPurify from 'dompurify';

const MAX_MERMAID_CHARS = 20_000;
const DIRECTIVE_REGEX = /%%\{[\s\S]*?\}%%/g;
const CLICK_DIRECTIVE_REGEX = /^\s*click\s+/gim;

export interface MermaidRenderResult {
  svg?: string;
  error?: string;
}

/**
 * Lazy-loaded, 100% local Mermaid diagram renderer with strict security enforcement
 * and in-memory caching so unchanged diagrams never re-render.
 */
@Injectable({ providedIn: 'root' })
export class MermaidRendererService {
  private readonly cache = new Map<string, string>();
  private initializedTheme: 'default' | 'dark' | null = null;
  private renderCounter = 0;

  async renderDiagram(rawCode: string, dark: boolean): Promise<MermaidRenderResult> {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      return { error: 'El bloque Mermaid está vacío.' };
    }

    if (trimmed.length > MAX_MERMAID_CHARS) {
      return {
        error: `El diagrama supera el límite seguro de ${MAX_MERMAID_CHARS} caracteres.`,
      };
    }

    // Strip embedded %%{init:...}%% directives & click handlers that could bypass strict security
    // Mermaid supports YAML frontmatter config as well as %%{init}%%. Do not
    // let untrusted Markdown override strict security or SVG-only labels.
    if (/^---\s*$/m.test(trimmed.split('\n')[0])) {
      return { error: 'La configuración YAML de Mermaid no está permitida. Pega el código del diagrama sin frontmatter.' };
    }
    // Image nodes and HTML media can otherwise request content while Mermaid lays
    // out its temporary DOM, before the resulting SVG is sanitized.
    if (/(?:<\s*(?:img|image|iframe|object|embed)\b|\b(?:img|image)\s*:|url\s*\()/i.test(trimmed)) {
      return { error: 'Las imágenes y recursos externos no están permitidos en diagramas Mermaid.' };
    }
    const safeCode = trimmed
      .replace(DIRECTIVE_REGEX, '')
      .replace(CLICK_DIRECTIVE_REGEX, '%% blocked-click ');

    const theme = dark ? 'dark' : 'default';
    const cacheKey = `${theme}::${safeCode}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return { svg: cached };
    }

    try {
      const mermaidModule = await import('mermaid');
      const mermaid = mermaidModule.default;

      if (this.initializedTheme !== theme) {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme,
          htmlLabels: false, // Mermaid 12 uses the global setting, including class/state diagrams.
          sequence: { useMaxWidth: true },
          maxTextSize: MAX_MERMAID_CHARS,
          deterministicIds: true,
        });
        this.initializedTheme = theme;
      }

      const id = `mk-mmd-${++this.renderCounter}`;
      const { svg } = await mermaid.render(id, safeCode);

      // Defense-in-depth SVG sanitization
      const cleanSvg = DOMPurify.sanitize(svg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'foreignObject', 'image', 'a'],
        FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'href', 'xlink:href'],
      });

      // Bound cache to 60 rendered diagrams
      if (this.cache.size >= 60) {
        const firstKey = this.cache.keys().next().value;
        if (firstKey !== undefined) {
          this.cache.delete(firstKey);
        }
      }
      this.cache.set(cacheKey, cleanSvg);
      return { svg: cleanSvg };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message.replace(/\n+/g, ' ').slice(0, 260)
          : 'Error de sintaxis en el diagrama Mermaid.';
      return { error: message };
    }
  }
}
