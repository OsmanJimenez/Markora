import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  redo,
  undo,
} from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
} from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { Diagnostic, lintGutter, linter } from '@codemirror/lint';
import { openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { clipboardRasterMarkdown } from '../../../core/io/local-raster-image';
import { MAX_DOCUMENT_SIZE_BYTES } from '../../../core/io/file-import.service';
import { ClipboardSmartService } from '../../../core/io/clipboard-smart.service';
import { analyzeMarkdownDiagnostics } from '../../../core/markdown/diagnostics.engine';

export interface SmartPasteOffer {
  from: number;
  to: number;
  rawHtml: string;
  plainText: string;
  isTsv: boolean;
}

const markoraLightHighlight = HighlightStyle.define([
  { tag: tags.heading, color: '#1e3a8a', fontWeight: '700' },
  { tag: tags.strong, fontWeight: '700', color: '#0f172a' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: '#64748b' },
  { tag: tags.link, color: '#1d4ed8', textDecoration: 'underline' },
  { tag: tags.url, color: '#0369a1' },
  { tag: tags.monospace, color: '#0f766e' },
  { tag: tags.quote, color: '#475569', fontStyle: 'italic' },
  { tag: tags.keyword, color: '#7c3aed' },
  { tag: tags.string, color: '#15803d' },
  { tag: tags.comment, color: '#64748b', fontStyle: 'italic' },
  { tag: tags.number, color: '#b45309' },
]);

const markoraDarkHighlight = HighlightStyle.define([
  { tag: tags.heading, color: '#93c5fd', fontWeight: '700' },
  { tag: tags.strong, fontWeight: '700', color: '#f8fafc' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: '#94a3b8' },
  { tag: tags.link, color: '#60a5fa', textDecoration: 'underline' },
  { tag: tags.url, color: '#38bdf8' },
  { tag: tags.monospace, color: '#5eead4' },
  { tag: tags.quote, color: '#94a3b8', fontStyle: 'italic' },
  { tag: tags.keyword, color: '#c4b5fd' },
  { tag: tags.string, color: '#86efac' },
  { tag: tags.comment, color: '#94a3b8', fontStyle: 'italic' },
  { tag: tags.number, color: '#fcd34d' },
]);

function buildEditorTheme(dark: boolean, fontSize: number) {
  return EditorView.theme(
    {
      '&': {
        height: '100%',
        backgroundColor: 'var(--mk-bg)',
        color: 'var(--mk-text)',
        fontSize: `${fontSize}px`,
      },
      '.cm-scroller': {
        fontFamily: 'var(--mk-font-mono)',
        lineHeight: '1.65',
        overflow: 'auto',
      },
      '.cm-content': {
        padding: '1rem 1.25rem 6rem',
        caretColor: 'var(--mk-accent)',
      },
      '.cm-gutters': {
        backgroundColor: 'var(--mk-bg-subtle)',
        color: 'var(--mk-text-subtle)',
        borderRight: '1px solid var(--mk-border)',
      },
      '.cm-activeLine': {
        backgroundColor: dark ? 'rgba(96, 165, 250, 0.08)' : 'rgba(30, 64, 175, 0.045)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: dark ? 'rgba(96, 165, 250, 0.14)' : 'rgba(30, 64, 175, 0.08)',
        color: 'var(--mk-text)',
      },
      '.cm-selectionBackground, ::selection': {
        backgroundColor: dark
          ? 'rgba(96, 165, 250, 0.28) !important'
          : 'rgba(30, 64, 175, 0.18) !important',
      },
      '.cm-panels': {
        backgroundColor: 'var(--mk-bg-elevated)',
        color: 'var(--mk-text)',
        borderBottom: '1px solid var(--mk-border)',
      },
      '.cm-tooltip': {
        backgroundColor: 'var(--mk-bg-elevated)',
        color: 'var(--mk-text)',
        border: '1px solid var(--mk-border-strong)',
        borderRadius: '6px',
      },
    },
    { dark },
  );
}

@Component({
  selector: 'mk-markdown-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mk-editor-shell">
      <div class="mk-editor-strip" role="toolbar" aria-label="Formato Markdown">
        <button type="button" class="mk-strip-btn" title="Encabezado H1" (click)="insertBlock('# ')">
          H1
        </button>
        <button type="button" class="mk-strip-btn" title="Encabezado H2" (click)="insertBlock('## ')">
          H2
        </button>
        <button type="button" class="mk-strip-btn" title="Encabezado H3" (click)="insertBlock('### ')">
          H3
        </button>
        <span class="mk-strip-sep" aria-hidden="true"></span>
        <button type="button" class="mk-strip-btn" title="Negrita (Ctrl+B)" (click)="wrapSelection('**', '**')">
          <strong>B</strong>
        </button>
        <button type="button" class="mk-strip-btn" title="Cursiva (Ctrl+I)" (click)="wrapSelection('*', '*')">
          <em>I</em>
        </button>
        <button type="button" class="mk-strip-btn" title="Tachado" (click)="wrapSelection('~~', '~~')">
          <s>S</s>
        </button>
        <button type="button" class="mk-strip-btn" title="Código inline (Ctrl+E)" (click)="wrapSelection('\`', '\`')">
          &lt;/&gt;
        </button>
        <span class="mk-strip-sep" aria-hidden="true"></span>
        <button type="button" class="mk-strip-btn" title="Lista" (click)="insertBlock('- ')">
          Lista
        </button>
        <button type="button" class="mk-strip-btn" title="Lista de tareas" (click)="insertBlock('- [ ] ')">
          Checklist
        </button>
        <button type="button" class="mk-strip-btn" title="Cita" (click)="insertBlock('> ')">
          Cita
        </button>
        <button type="button" class="mk-strip-btn" title="Alerta GitHub" (click)="insertAlert()">
          Alerta
        </button>
        <button type="button" class="mk-strip-btn" title="Enlace (Ctrl+L)" (click)="insertLink()">
          Enlace
        </button>
        <button type="button" class="mk-strip-btn" title="Insertar o editar tabla en el cursor" (click)="tableEditorRequested.emit()">
          Tabla
        </button>
        <button type="button" class="mk-strip-btn" title="Bloque de código" (click)="insertCodeBlock()">
          Código
        </button>
        <button type="button" class="mk-strip-btn" title="Diagrama Mermaid" (click)="insertMermaidBlock()">
          Mermaid
        </button>
        <span class="mk-strip-sep" aria-hidden="true"></span>
        <button type="button" class="mk-strip-btn" title="Deshacer (Ctrl+Z)" (click)="runUndo()">
          Deshacer
        </button>
        <button type="button" class="mk-strip-btn" title="Rehacer (Ctrl+Y)" (click)="runRedo()">
          Rehacer
        </button>
        <button type="button" class="mk-strip-btn" title="Buscar y reemplazar (Ctrl+F)" (click)="openFindReplace()">
          Buscar
        </button>
      </div>

      <div #editorHost class="mk-editor-host" aria-label="Editor de Markdown"></div>
    </div>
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

    .mk-editor-shell {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--mk-bg);
    }

    .mk-editor-strip {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.2rem;
      padding: 0.32rem 0.6rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-subtle);
      flex: 0 0 auto;
    }

    .mk-strip-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--mk-text-muted);
      font-family: var(--mk-font-sans);
      font-size: 0.75rem;
      font-weight: 500;
      padding: 0.2rem 0.45rem;
      border-radius: 5px;
      cursor: pointer;
      line-height: 1.25;

      &:hover {
        background: var(--mk-bg-hover);
        color: var(--mk-text);
        border-color: var(--mk-border);
      }

      &:focus-visible {
        outline: 2px solid var(--mk-accent);
        outline-offset: 1px;
      }
    }

    .mk-strip-sep {
      width: 1px;
      height: 16px;
      background: var(--mk-border-strong);
      margin: 0 0.18rem;
    }

    .mk-editor-host {
      flex: 1 1 auto;
      min-height: 0;
      overflow: hidden;
    }
  `,
})
export class MarkdownEditorComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly smartClipboard = inject(ClipboardSmartService);
  private readonly editorHost = viewChild.required<ElementRef<HTMLElement>>('editorHost');

  readonly content = input<string>('');
  readonly documentId = input<string | null>(null);
  readonly dark = input<boolean>(false);
  readonly wordWrap = input<boolean>(true);
  readonly showLineNumbers = input<boolean>(true);
  readonly fontSize = input<number>(14);
  readonly enableStyleLint = input<boolean>(true);

  readonly contentChange = output<string>();
  readonly topLineChange = output<number>();
  readonly cursorLineChange = output<number>();
  readonly tableEditorRequested = output<void>();
  readonly smartPasteOffered = output<SmartPasteOffer>();
  readonly pasteFeedback = output<string>();

  private view: EditorView | null = null;
  private isApplyingExternalChange = false;
  private isProgrammaticScroll = false;
  private scrollUnlockTimer: ReturnType<typeof setTimeout> | null = null;
  private lastDocumentId: string | null = null;

  private readonly themeCompartment = new Compartment();
  private readonly wrapCompartment = new Compartment();
  private readonly gutterCompartment = new Compartment();
  private readonly lintCompartment = new Compartment();

  constructor() {
    effect(() => {
      const nextDocId = this.documentId();
      const nextContent = this.content();
      if (!this.view) {
        return;
      }
      const currentText = this.view.state.doc.toString();
      if (nextDocId !== this.lastDocumentId) {
        this.lastDocumentId = nextDocId;
        this.replaceStateForDocument(nextContent);
      } else if (nextContent !== currentText) {
        this.isApplyingExternalChange = true;
        try {
          this.view.dispatch({
            changes: { from: 0, to: currentText.length, insert: nextContent },
          });
        } finally {
          this.isApplyingExternalChange = false;
        }
      }
    });

    effect(() => {
      const isDark = this.dark();
      const size = this.fontSize();
      if (!this.view) {
        return;
      }
      this.view.dispatch({
        effects: this.themeCompartment.reconfigure([
          buildEditorTheme(isDark, size),
          syntaxHighlighting(isDark ? markoraDarkHighlight : markoraLightHighlight),
        ]),
      });
    });

    effect(() => {
      const wrap = this.wordWrap();
      if (!this.view) {
        return;
      }
      this.view.dispatch({
        effects: this.wrapCompartment.reconfigure(wrap ? EditorView.lineWrapping : []),
      });
    });

    effect(() => {
      const show = this.showLineNumbers();
      if (!this.view) {
        return;
      }
      this.view.dispatch({
        effects: this.gutterCompartment.reconfigure(
          show
            ? [lineNumbers(), highlightActiveLineGutter(), foldGutter(), lintGutter()]
            : [foldGutter(), lintGutter()],
        ),
      });
    });

    effect(() => {
      const styleRules = this.enableStyleLint();
      if (!this.view) {
        return;
      }
      this.view.dispatch({
        effects: this.lintCompartment.reconfigure(this.buildLinter(styleRules)),
      });
    });
  }

  ngAfterViewInit(): void {
    this.lastDocumentId = this.documentId();
    const state = this.createState(this.content());
    this.view = new EditorView({
      state,
      parent: this.editorHost().nativeElement,
    });

    const scroller = this.view.scrollDOM;
    const onScroll = () => {
      if (this.isProgrammaticScroll || !this.view) {
        return;
      }
      const block = this.view.lineBlockAtHeight(scroller.scrollTop + 4);
      const line = this.view.state.doc.lineAt(block.from).number;
      this.topLineChange.emit(line);
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => {
      scroller.removeEventListener('scroll', onScroll);
      if (this.scrollUnlockTimer !== null) {
        clearTimeout(this.scrollUnlockTimer);
      }
      this.view?.destroy();
      this.view = null;
    });
  }

  private async pasteImages(files: File[], view: EditorView): Promise<void> {
    const initialDoc = view.state.doc;
    const documentId = this.documentId();
    const selection = view.state.selection;
    try {
      if (files.length > 4) throw new Error('Pega hasta 4 imágenes a la vez.');
      if (selection.ranges.length !== 1) throw new Error('Selecciona un único punto de inserción.');
      const { from, to } = selection.main;
      const selected = initialDoc.sliceString(from, to);
      const snippets = await Promise.all(files.map(file => clipboardRasterMarkdown(file, selected)));
      const preceding = initialDoc.sliceString(Math.max(0, from - 2), from);
      const following = initialDoc.sliceString(to, Math.min(initialDoc.length, to + 2));
      const prefix = from === 0 || preceding.endsWith('\n\n') ? '' : preceding.endsWith('\n') ? '\n' : '\n\n';
      const suffix = following.startsWith('\n\n') ? '' : following.startsWith('\n') ? '\n' : '\n\n';
      const insert = prefix + snippets.join('\n\n') + suffix;
      const candidate = initialDoc.sliceString(0, from) + insert + initialDoc.sliceString(to);
      if (new Blob([candidate]).size > MAX_DOCUMENT_SIZE_BYTES) {
        throw new Error('El documento con las imágenes supera 2 MB. Reduce las imágenes o usa otro documento.');
      }
      // Async decoding must never insert private content into a different document,
      // overwrite a subsequent edit, or unexpectedly move the user's cursor.
      if (this.view !== view || this.documentId() !== documentId ||
          view.state.doc !== initialDoc || !view.state.selection.eq(selection)) {
        throw new Error('Cambió el documento o la selección. Vuelve a pegar la imagen.');
      }
      view.dispatch(view.state.replaceSelection(insert));
      this.pasteFeedback.emit(files.length === 1 ? 'Imagen local añadida al documento.' : 'Imágenes locales añadidas al documento.');
    } catch (err) {
      this.pasteFeedback.emit(err instanceof Error ? err.message : 'No se pudo leer la imagen.');
    }
  }

  /**
   * Dispatches a full-document or partial transformation as a single undoable CodeMirror transaction.
   */
  applyUndoableDocumentChange(nextDoc: string): void {
    if (!this.view) {
      this.contentChange.emit(nextDoc);
      return;
    }
    const current = this.view.state.doc.toString();
    if (current === nextDoc) {
      return;
    }
    this.view.dispatch({
      changes: { from: 0, to: current.length, insert: nextDoc },
    });
    this.view.focus();
  }

  replaceRange(from: number, to: number, insert: string): void {
    if (!this.view) {
      return;
    }
    const docLen = this.view.state.doc.length;
    const safeFrom = Math.max(0, Math.min(docLen, from));
    const safeTo = Math.max(safeFrom, Math.min(docLen, to));
    this.view.dispatch({
      changes: { from: safeFrom, to: safeTo, insert },
      selection: { anchor: safeFrom + insert.length },
    });
    this.view.focus();
  }

  insertAtSelection(snippet: string): void {
    if (!this.view) {
      return;
    }
    const { from, to } = this.view.state.selection.main;
    this.view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + snippet.length },
    });
    this.view.focus();
  }

  getSelectedText(): string {
    if (!this.view) {
      return '';
    }
    const { from, to } = this.view.state.selection.main;
    return this.view.state.sliceDoc(from, to);
  }

  getCursorLine(): number {
    if (!this.view) {
      return 1;
    }
    return this.view.state.doc.lineAt(this.view.state.selection.main.head).number;
  }

  insertAlert(): void {
    this.insertAtSelection('\n> [!NOTE]\n> Nota importante aquí.\n');
  }

  scrollToLine(lineNumber1Based: number): void {
    if (!this.view) {
      return;
    }
    const clamped = Math.max(1, Math.min(this.view.state.doc.lines, lineNumber1Based));
    const lineInfo = this.view.state.doc.line(clamped);
    const block = this.view.lineBlockAt(lineInfo.from);

    this.isProgrammaticScroll = true;
    this.view.scrollDOM.scrollTop = Math.max(0, block.top - 8);

    if (this.scrollUnlockTimer !== null) {
      clearTimeout(this.scrollUnlockTimer);
    }
    this.scrollUnlockTimer = setTimeout(() => {
      this.isProgrammaticScroll = false;
    }, 120);
  }

  focusAndRevealLine(lineNumber1Based: number): void {
    if (!this.view) {
      return;
    }
    const clamped = Math.max(1, Math.min(this.view.state.doc.lines, lineNumber1Based));
    const lineInfo = this.view.state.doc.line(clamped);
    this.view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    });
    this.view.focus();
  }

  selectLineRange(startLine1Based: number, endLine1Based: number): void {
    if (!this.view) {
      return;
    }
    const total = this.view.state.doc.lines;
    const start = this.view.state.doc.line(Math.max(1, Math.min(total, startLine1Based)));
    const end = this.view.state.doc.line(Math.max(start.number, Math.min(total, endLine1Based)));
    this.view.dispatch({
      selection: { anchor: start.from, head: end.to },
      effects: EditorView.scrollIntoView(start.from, { y: 'center' }),
    });
    this.view.focus();
  }

  openFindReplace(): void {
    if (this.view) {
      openSearchPanel(this.view);
      this.view.focus();
    }
  }

  runUndo(): void {
    if (this.view) {
      undo(this.view);
      this.view.focus();
    }
  }

  runRedo(): void {
    if (this.view) {
      redo(this.view);
      this.view.focus();
    }
  }

  wrapSelection(prefix: string, suffix: string): void {
    if (!this.view) {
      return;
    }
    const { from, to } = this.view.state.selection.main;
    const selected = this.view.state.sliceDoc(from, to) || 'texto';
    this.view.dispatch({
      changes: { from, to, insert: `${prefix}${selected}${suffix}` },
      selection: { anchor: from + prefix.length, head: from + prefix.length + selected.length },
    });
    this.view.focus();
  }

  insertBlock(prefix: string): void {
    if (!this.view) {
      return;
    }
    const { from } = this.view.state.selection.main;
    const line = this.view.state.doc.lineAt(from);
    this.view.dispatch({
      changes: { from: line.from, to: line.from, insert: prefix },
      selection: { anchor: line.from + prefix.length },
    });
    this.view.focus();
  }

  insertLink(): void {
    if (!this.view) {
      return;
    }
    const { from, to } = this.view.state.selection.main;
    const label = this.view.state.sliceDoc(from, to) || 'texto del enlace';
    const snippet = `[${label}](https://ejemplo.dev)`;
    this.view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + label.length + 3, head: from + snippet.length - 1 },
    });
    this.view.focus();
  }

  insertCodeBlock(): void {
    this.insertAtSelection('\n```typescript\n// Código\n```\n');
  }

  insertMermaidBlock(): void {
    this.insertAtSelection('\n```mermaid\nflowchart LR\n  A[Inicio] --> B[Resultado]\n```\n');
  }

  private buildLinter(enableStyleRules: boolean) {
    return linter(
      (view) => {
        const text = view.state.doc.toString();
        const items = analyzeMarkdownDiagnostics(text, { enableStyleRules });
        const docLen = view.state.doc.length;
        return items.map(
          (item): Diagnostic => ({
            from: Math.max(0, Math.min(docLen, item.from)),
            to: Math.max(0, Math.min(docLen, Math.max(item.from, item.to))),
            severity: item.severity,
            source: item.ruleId,
            message: item.message,
            ...(item.applyFix && item.fixLabel
              ? {
                  actions: [
                    {
                      name: item.fixLabel,
                      apply: (v) => {
                        const updated = item.applyFix!(v.state.doc.toString());
                        v.dispatch({
                          changes: { from: 0, to: v.state.doc.length, insert: updated },
                        });
                      },
                    },
                  ],
                }
              : {}),
          }),
        );
      },
      { delay: 450 },
    );
  }

  private replaceStateForDocument(content: string): void {
    if (!this.view) {
      return;
    }
    this.view.setState(this.createState(content));
  }

  private createState(doc: string): EditorState {
    const isDark = this.dark();
    return EditorState.create({
      doc,
      extensions: [
        history(),
        drawSelection(),
        highlightActiveLine(),
        bracketMatching(),
        search({ top: true }),
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        keymap.of([
          {
            key: 'Mod-b',
            run: () => {
              this.wrapSelection('**', '**');
              return true;
            },
          },
          {
            key: 'Mod-i',
            run: () => {
              this.wrapSelection('*', '*');
              return true;
            },
          },
          {
            key: 'Mod-e',
            run: () => {
              this.wrapSelection('`', '`');
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          ...foldKeymap,
        ]),
        this.themeCompartment.of([
          buildEditorTheme(isDark, this.fontSize()),
          syntaxHighlighting(isDark ? markoraDarkHighlight : markoraLightHighlight),
        ]),
        this.wrapCompartment.of(this.wordWrap() ? EditorView.lineWrapping : []),
        this.gutterCompartment.of(
          this.showLineNumbers()
            ? [lineNumbers(), highlightActiveLineGutter(), foldGutter(), lintGutter()]
            : [foldGutter(), lintGutter()],
        ),
        this.lintCompartment.of(this.buildLinter(this.enableStyleLint())),
        EditorView.domEventHandlers({
          paste: (event, view) => {
            const plainText = event.clipboardData?.getData('text/plain') ?? '';
            const rawHtml = event.clipboardData?.getData('text/html') ?? '';

            // Clipboard binary images are not HTML. Preserve actual pixels as a
            // single undoable Markdown edit; never retrieve URLs from clipboard HTML.
            const files = Array.from(event.clipboardData?.files ?? []).filter(file => file.type.startsWith('image/'));
            if (!files.length) {
              for (const item of Array.from(event.clipboardData?.items ?? [])) {
                if (item.kind === 'file' && item.type.startsWith('image/')) {
                  const file = item.getAsFile();
                  if (file) files.push(file);
                }
              }
            }
            if (files.length) {
              event.preventDefault();
              void this.pasteImages(files, view);
              return true;
            }

            // Bare Mermaid code copied from a diagram editor needs a Markdown fence.
            // Preserve plain-text and fenced paste behavior for all other snippets.
            const caret = view.state.selection.main;
            const line = view.state.doc.lineAt(caret.from);
            // Avoid nested fences inside an existing Markdown code block.
            if (caret.empty && !line.text.trim() && this.smartClipboard.isBareMermaid(plainText) &&
                !this.smartClipboard.isInsideFencedBlock(view.state.doc.sliceString(0, line.from))) {
              event.preventDefault();
              const snippet = this.smartClipboard.wrapAsCodeBlock(plainText.trim(), 'mermaid');
              view.dispatch(view.state.replaceSelection(snippet + '\n'));
              this.pasteFeedback.emit('Código Mermaid insertado como diagrama editable.');
              return true;
            }

            // 1. Pasting a safe URL onto selected text -> wrap as Markdown link
            const { from, to } = view.state.selection.main;
            if (to > from && plainText.trim()) {
              const selected = view.state.sliceDoc(from, to);
              const wrapped = this.smartClipboard.wrapSelectionWithUrl(selected, plainText);
              if (wrapped) {
                event.preventDefault();
                view.dispatch({
                  changes: { from, to, insert: wrapped },
                  selection: { anchor: from + wrapped.length },
                });
                return true;
              }
            }

            // 2. Offer non-destructive Smart Paste conversion when rich HTML or TSV is detected
            const isTsv = this.smartClipboard.isTabularText(plainText);
            const hasRichHtml =
              rawHtml.trim().length > 0 && /<(h[1-6]|table|ul|ol|strong|em|a\s|pre|blockquote)\b/i.test(rawHtml);

            if (isTsv || hasRichHtml) {
              const insertStart = from;
              const insertEnd = from + plainText.length;
              queueMicrotask(() => {
                this.smartPasteOffered.emit({
                  from: insertStart,
                  to: insertEnd,
                  rawHtml,
                  plainText,
                  isTsv,
                });
              });
            }

            return false;
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !this.isApplyingExternalChange) {
            this.contentChange.emit(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const line = update.state.doc.lineAt(update.state.selection.main.head).number;
            this.cursorLineChange.emit(line);
          }
        }),
      ],
    });
  }
}
