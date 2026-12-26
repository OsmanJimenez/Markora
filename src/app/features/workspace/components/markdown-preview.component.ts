import { writePlatformClipboardText } from '../../../core/io/platform-clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { sanitizeMarkdownHtml } from '../../../core/markdown/html-sanitizer';
import { MermaidRendererService } from '../../../core/markdown/mermaid-renderer.service';
import { ReadingWidth } from '../../../core/models/markdown-document.model';

export interface PreviewTaskToggleEvent {
  line: number;
  checked: boolean;
}

export interface PreviewBlockActionEvent {
  type: 'locate' | 'select' | 'copyMarkdown' | 'copyText' | 'editTable' | 'duplicate' | 'moveUp' | 'moveDown' | 'delete';
  startLine: number;
  endLine: number;
  blockType: string;
  plainText: string;
}

interface SelectedBlockContext {
  startLine: number;
  endLine: number;
  blockType: string;
  plainText: string;
}

@Component({
  selector: 'mk-markdown-preview',
  standalone: true,
  imports: [AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #scrollContainer
      class="mk-preview-scroll"
      [class.mk-preview-scroll--reader]="readerMode()"
      [class.mk-preview-scroll--code-wrap]="codeBlockWrap()"
      (scroll)="onScroll()"
    >
      @if (activeBlock() && !readerMode()) {
        <div class="mk-context-bar" role="toolbar" aria-label="Acciones del bloque seleccionado">
          <span class="mk-context-bar__tag">
            {{ blockLabel(activeBlock()!.blockType) }} · L{{ activeBlock()!.startLine }}–{{ activeBlock()!.endLine }}
          </span>
          <button type="button" class="mk-ctx-btn" (click)="emitBlockAction('locate')">
            Ir al editor
          </button>
          <button type="button" class="mk-ctx-btn" (click)="emitBlockAction('select')">
            Seleccionar
          </button>
          @if (activeBlock()!.blockType === 'table') {
            <button type="button" class="mk-ctx-btn mk-ctx-btn--accent" (click)="emitBlockAction('editTable')">
              Editar tabla
            </button>
          }
          <button type="button" class="mk-ctx-btn" (click)="emitBlockAction('copyMarkdown')">
            Copiar MD
          </button>
          <button type="button" class="mk-ctx-btn" (click)="emitBlockAction('moveUp')" title="Mover bloque arriba">
            ↑
          </button>
          <button type="button" class="mk-ctx-btn" (click)="emitBlockAction('moveDown')" title="Mover bloque abajo">
            ↓
          </button>
          <button type="button" class="mk-ctx-btn" (click)="emitBlockAction('duplicate')">
            Duplicar
          </button>
          <button type="button" class="mk-ctx-btn mk-ctx-btn--danger" (click)="emitBlockAction('delete')">
            Eliminar
          </button>
          <button type="button" class="mk-ctx-btn" aria-label="Cerrar barra contextual" (click)="clearActiveBlock()">
            ×
          </button>
        </div>
      }

      <article
        #contentHost
        class="mk-markdown-body"
        [class.mk-markdown-body--reader]="readerMode()"
        [class.mk-markdown-body--narrow]="readingWidth() === 'narrow'"
        [class.mk-markdown-body--wide]="readingWidth() === 'wide'"
        [style.font-size.px]="previewFontSize()"
        aria-label="Previsualización del documento Markdown"
        (click)="onContentClick($event)"
        (dblclick)="onContentDblClick($event)"
        (change)="onContentChange($event)"
      ></article>
    </div>

    @if (zoomedMermaidSvg()) {
      <div
        class="mk-zoom-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Vista ampliada de diagrama Mermaid"
        (click)="zoomedMermaidSvg.set(null)"
        (keydown.escape)="zoomedMermaidSvg.set(null)"
      >
        <div class="mk-zoom-card" (click)="$event.stopPropagation()">
          <div class="mk-zoom-head">
            <span>Diagrama Mermaid (vista ampliada)</span>
            <button atrIconButton size="small" type="button" aria-label="Cerrar vista ampliada" (click)="zoomedMermaidSvg.set(null)">
              <atr-icon name="mk-close" />
            </button>
          </div>
          <div #zoomHost class="mk-zoom-body"></div>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
      height: 100%;
    }

    .mk-preview-scroll {
      flex: 1 1 auto;
      overflow-y: auto;
      overflow-x: hidden;
      background: var(--mk-bg);
      padding: 1.4rem 1.85rem 5rem;
      position: relative;
    }

    .mk-preview-scroll--reader {
      padding: 1.5rem clamp(1.25rem, 3vw, 2.75rem) 5rem;
    }

    .mk-context-bar {
      position: sticky;
      top: 0;
      z-index: 15;
      margin: -0.75rem auto 0.9rem;
      max-width: 82ch;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.25rem;
      padding: 0.35rem 0.55rem;
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-md);
      background: var(--mk-bg-elevated);
      box-shadow: var(--mk-shadow-sm);
    }

    .mk-context-bar__tag {
      font-size: 0.72rem;
      font-family: var(--mk-font-mono);
      color: var(--mk-text-subtle);
      margin-right: 0.35rem;
    }

    .mk-ctx-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--mk-text-muted);
      font-family: var(--mk-font-sans);
      font-size: 0.75rem;
      font-weight: 500;
      padding: 0.18rem 0.45rem;
      border-radius: 5px;
      cursor: pointer;

      &:hover,
      &:focus-visible {
        background: var(--mk-bg-hover);
        color: var(--mk-text);
        border-color: var(--mk-border);
        outline: none;
      }
    }

    .mk-ctx-btn--accent {
      background: var(--mk-accent-soft);
      color: var(--mk-accent);
      font-weight: 600;
    }

    .mk-ctx-btn--danger:hover {
      color: var(--mk-danger);
    }

    .mk-markdown-body {
      width: 100%;
      max-width: 100%;
      margin: 0 auto;
    }

    .mk-markdown-body--reader {
      max-width: min(1280px, 100%);
    }

    .mk-markdown-body--narrow {
      max-width: 72ch;
    }

    .mk-markdown-body--wide {
      max-width: 100%;
    }

    .mk-zoom-backdrop {
      position: fixed;
      inset: 0;
      z-index: 990;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(2px);
    }

    .mk-zoom-card {
      width: min(1100px, 95vw);
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      background: var(--mk-bg-elevated);
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-lg);
      box-shadow: var(--mk-shadow-md);
      overflow: hidden;
    }

    .mk-zoom-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.65rem 1rem;
      border-bottom: 1px solid var(--mk-border);
      font-size: 0.86rem;
      font-weight: 600;
    }

    .mk-zoom-body {
      flex: 1 1 auto;
      overflow: auto;
      padding: 1.25rem;
      display: flex;
      justify-content: center;
      align-items: center;
    }
  `,
})
export class MarkdownPreviewComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly mermaidService = inject(MermaidRendererService);
  private readonly scrollContainer = viewChild.required<ElementRef<HTMLElement>>('scrollContainer');
  private readonly contentHost = viewChild.required<ElementRef<HTMLElement>>('contentHost');
  private readonly zoomHost = viewChild<ElementRef<HTMLElement>>('zoomHost');

  readonly html = input<string>('');
  readonly readerMode = input<boolean>(false);
  readonly dark = input<boolean>(false);
  readonly previewFontSize = input<number>(15);
  readonly readingWidth = input<ReadingWidth>('standard');
  readonly codeBlockWrap = input<boolean>(false);

  readonly taskToggle = output<PreviewTaskToggleEvent>();
  readonly topLineChange = output<number>();
  readonly codeCopied = output<void>();
  readonly blockAction = output<PreviewBlockActionEvent>();

  readonly activeBlock = signal<SelectedBlockContext | null>(null);
  readonly zoomedMermaidSvg = signal<string | null>(null);

  private isProgrammaticScroll = false;
  private scrollUnlockTimer: ReturnType<typeof setTimeout> | null = null;
  private renderGeneration = 0;

  constructor() {
    effect(() => {
      const sanitized = sanitizeMarkdownHtml(this.html());
      const isDark = this.dark();
      const host = this.contentHost().nativeElement;
      host.innerHTML = sanitized;
      const gen = ++this.renderGeneration;
      void this.hydrateMermaidBlocks(host, isDark, gen);
    });

    effect(() => {
      const svg = this.zoomedMermaidSvg();
      const zoomEl = this.zoomHost()?.nativeElement;
      if (svg && zoomEl) {
        zoomEl.innerHTML = svg;
      }
    });

    this.destroyRef.onDestroy(() => {
      if (this.scrollUnlockTimer !== null) {
        clearTimeout(this.scrollUnlockTimer);
      }
    });
  }

  blockLabel(type: string): string {
    const labels: Record<string, string> = {
      heading: 'Encabezado',
      paragraph: 'Párrafo',
      list: 'Lista',
      blockquote: 'Cita',
      table: 'Tabla',
      code: 'Código',
      mermaid: 'Mermaid',
      alert: 'Alerta',
      hr: 'Separador',
    };
    return labels[type] ?? 'Bloque';
  }

  clearActiveBlock(): void {
    this.activeBlock.set(null);
    this.contentHost()
      .nativeElement.querySelectorAll('.mk-block-selected')
      .forEach((el) => el.classList.remove('mk-block-selected'));
  }

  emitBlockAction(type: PreviewBlockActionEvent['type']): void {
    const block = this.activeBlock();
    if (!block) {
      return;
    }
    this.blockAction.emit({
      type,
      startLine: block.startLine,
      endLine: block.endLine,
      blockType: block.blockType,
      plainText: block.plainText,
    });
    if (type === 'delete') {
      this.clearActiveBlock();
    }
  }

  onScroll(): void {
    if (this.isProgrammaticScroll) {
      return;
    }
    const container = this.scrollContainer().nativeElement;
    const containerTop = container.getBoundingClientRect().top;
    const elements = this.contentHost().nativeElement.querySelectorAll<HTMLElement>('[data-source-line]');

    let bestLine = 1;
    for (const el of Array.from(elements)) {
      const rect = el.getBoundingClientRect();
      if (rect.top - containerTop >= -8) {
        const parsed = Number(el.getAttribute('data-source-line'));
        if (!Number.isNaN(parsed) && parsed > 0) {
          bestLine = parsed;
        }
        break;
      }
      const parsed = Number(el.getAttribute('data-source-line'));
      if (!Number.isNaN(parsed) && parsed > 0) {
        bestLine = parsed;
      }
    }

    this.topLineChange.emit(bestLine);
  }

  scrollToLine(targetLine: number): void {
    const container = this.scrollContainer().nativeElement;
    const elements = Array.from(
      this.contentHost().nativeElement.querySelectorAll<HTMLElement>('[data-source-line]'),
    );
    if (elements.length === 0) {
      return;
    }

    let prevEl: HTMLElement | null = null;
    let prevLine = 1;
    let nextEl: HTMLElement | null = null;
    let nextLine = targetLine;

    for (const el of elements) {
      const line = Number(el.getAttribute('data-source-line'));
      if (Number.isNaN(line)) {
        continue;
      }
      if (line <= targetLine) {
        prevEl = el;
        prevLine = line;
      } else {
        nextEl = el;
        nextLine = line;
        break;
      }
    }

    const containerRect = container.getBoundingClientRect();
    let targetScrollTop = 0;

    if (prevEl && nextEl && nextLine > prevLine) {
      const prevTop = prevEl.getBoundingClientRect().top - containerRect.top + container.scrollTop;
      const nextTop = nextEl.getBoundingClientRect().top - containerRect.top + container.scrollTop;
      const fraction = (targetLine - prevLine) / (nextLine - prevLine);
      targetScrollTop = prevTop + (nextTop - prevTop) * fraction;
    } else if (prevEl) {
      targetScrollTop = prevEl.getBoundingClientRect().top - containerRect.top + container.scrollTop;
    }

    this.isProgrammaticScroll = true;
    container.scrollTop = Math.max(0, targetScrollTop - 12);

    if (this.scrollUnlockTimer !== null) {
      clearTimeout(this.scrollUnlockTimer);
    }
    this.scrollUnlockTimer = setTimeout(() => {
      this.isProgrammaticScroll = false;
    }, 120);
  }

  scrollToHeading(headingId: string): void {
    const host = this.contentHost().nativeElement;
    const target = host.querySelector<HTMLElement>(`#${CSS.escape(headingId)}`);
    if (!target) {
      return;
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.classList.remove('mk-heading-flash');
    void target.offsetWidth;
    target.classList.add('mk-heading-flash');
  }

  onContentChange(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!(target instanceof HTMLInputElement) || target.type !== 'checkbox') {
      return;
    }
    const rawLine = target.getAttribute('data-task-line');
    if (!rawLine) {
      return;
    }
    const line = Number(rawLine);
    if (!Number.isInteger(line) || line < 1) {
      return;
    }
    this.taskToggle.emit({ line, checked: target.checked });
  }

  onContentDblClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const blockEl = target?.closest<HTMLElement>('[data-block-type]');
    if (!blockEl) {
      return;
    }
    const startLine = Number(blockEl.getAttribute('data-source-line')) || 1;
    const endLine = Number(blockEl.getAttribute('data-source-line-end')) || startLine;
    const blockType = blockEl.getAttribute('data-block-type') ?? 'paragraph';
    this.blockAction.emit({
      type: 'locate',
      startLine,
      endLine,
      blockType,
      plainText: blockEl.textContent ?? '',
    });
  }

  onContentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }

    // Copy code block
    const copyBtn = target.closest<HTMLButtonElement>('button[data-copy-code]');
    if (copyBtn) {
      const block = copyBtn.closest('.mk-code-block');
      const codeText = block?.querySelector('pre code')?.textContent ?? '';
      if (codeText) {
        void this.copyCode(codeText, copyBtn);
      }
      return;
    }

    // Mermaid toggle code/visual
    const mmdToggle = target.closest<HTMLButtonElement>('button[data-mermaid-toggle]');
    if (mmdToggle) {
      const block = mmdToggle.closest<HTMLElement>('.mk-mermaid-block');
      if (block) {
        const showingCode = block.classList.toggle('is-showing-code');
        mmdToggle.textContent = showingCode ? 'Ver diagrama' : 'Ver código';
      }
      return;
    }

    // Mermaid copy code
    const mmdCopy = target.closest<HTMLButtonElement>('button[data-mermaid-copy]');
    if (mmdCopy) {
      const block = mmdCopy.closest<HTMLElement>('.mk-mermaid-block');
      const code = block?.querySelector('.mk-mermaid-source code')?.textContent ?? '';
      if (code) {
        void this.copyCode(code, mmdCopy);
      }
      return;
    }

    // Mermaid zoom modal
    const mmdZoom = target.closest<HTMLButtonElement>('button[data-mermaid-zoom]');
    if (mmdZoom) {
      const block = mmdZoom.closest<HTMLElement>('.mk-mermaid-block');
      const svg = block?.querySelector('.mk-mermaid-canvas')?.innerHTML ?? '';
      if (svg && svg.includes('<svg')) {
        this.zoomedMermaidSvg.set(svg);
      }
      return;
    }

    // Internal anchor links
    const anchor = target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (anchor) {
      const href = anchor.getAttribute('href');
      if (href && href.length > 1) {
        event.preventDefault();
        this.scrollToHeading(href.slice(1));
      }
      return;
    }

    // Ignore clicks on interactive controls
    if (target.closest('a, input, button')) {
      return;
    }

    // Select top-level block for contextual toolbar
    const blockEl = target.closest<HTMLElement>('[data-block-type]');
    if (blockEl && !this.readerMode()) {
      this.contentHost()
        .nativeElement.querySelectorAll('.mk-block-selected')
        .forEach((el) => el.classList.remove('mk-block-selected'));
      blockEl.classList.add('mk-block-selected');

      const startLine = Number(blockEl.getAttribute('data-source-line')) || 1;
      const endLine = Number(blockEl.getAttribute('data-source-line-end')) || startLine;
      const blockType = blockEl.getAttribute('data-block-type') ?? 'paragraph';
      this.activeBlock.set({
        startLine,
        endLine,
        blockType,
        plainText: blockEl.textContent ?? '',
      });
    }
  }

  private async hydrateMermaidBlocks(host: HTMLElement, isDark: boolean, gen: number): Promise<void> {
    const blocks = Array.from(host.querySelectorAll<HTMLElement>('[data-mermaid-block="true"]'));
    if (blocks.length === 0) {
      return;
    }

    for (const block of blocks) {
      if (gen !== this.renderGeneration) {
        return;
      }
      const code = block.querySelector('.mk-mermaid-source code')?.textContent ?? '';
      const canvas = block.querySelector<HTMLElement>('.mk-mermaid-canvas');
      if (!canvas) {
        continue;
      }

      const result = await this.mermaidService.renderDiagram(code, isDark);
      if (gen !== this.renderGeneration) {
        return;
      }

      if (result.svg) {
        canvas.innerHTML = result.svg;
        canvas.classList.remove('is-error');
      } else {
        canvas.textContent = result.error ?? 'Error al renderizar el diagrama Mermaid.';
        canvas.classList.add('is-error');
      }
    }
  }

  private async copyCode(code: string, button: HTMLButtonElement): Promise<void> {
    try {
      await writePlatformClipboardText(code);
      const previous = button.textContent;
      button.textContent = 'Copiado';
      button.classList.add('is-copied');
      this.codeCopied.emit();
      setTimeout(() => {
        button.textContent = previous || 'Copiar';
        button.classList.remove('is-copied');
      }, 1500);
    } catch {
      // Clipboard denied
    }
  }
}
