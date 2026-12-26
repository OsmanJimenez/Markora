import { canReadPlatformClipboard, readPlatformClipboardText } from '../../../core/io/platform-clipboard';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { MergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { DiffSourceMode, MarkdownDocument } from '../../../core/models/markdown-document.model';

@Component({
  selector: 'mk-diff-viewer',
  standalone: true,
  imports: [AtralumeButton, AtralumeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mk-diff-shell">
      <div class="mk-diff-header">
        <div class="mk-diff-legend">
          <span class="mk-diff-title">Comparación de documentos</span>

          <select
            class="mk-diff-select"
            aria-label="Seleccionar fuente de referencia para comparar"
            [value]="mode()"
            (change)="onModeChange($any($event.target).value)"
          >
            @if (hasOriginal()) {
              <option value="original">Copia original importada</option>
            }
            <option value="document">Otro documento local</option>
            <option value="pasted">Texto pegado temporal</option>
          </select>

          @if (mode() === 'document') {
            <select
              class="mk-diff-select"
              aria-label="Elegir documento de referencia"
              [value]="selectedDocId()"
              (change)="selectedDocId.set($any($event.target).value)"
            >
              @if (otherDocuments().length === 0) {
                <option value="">Sin otros documentos locales</option>
              } @else {
                @for (doc of otherDocuments(); track doc.id) {
                  <option [value]="doc.id">{{ doc.title }}</option>
                }
              }
            </select>
          }

          @if (mode() === 'pasted') {
            <button atrButton appearance="outlined" size="small" type="button" (click)="pasteTemporaryReference()">
              Pegar referencia
            </button>
          }

          <span class="mk-diff-pill">Referencia (solo lectura) → Actual (editable)</span>
        </div>

        <div class="mk-diff-actions">
          @if (mode() === 'original' && hasOriginal()) {
            <button
              atrButton
              appearance="outlined"
              size="small"
              type="button"
              [disabled]="effectiveReference() === currentContent()"
              (click)="restoreRequested.emit()"
            >
              <atr-icon name="mk-rotate-ccw" />
              Restaurar original
            </button>
          }
          <button atrButton appearance="text" size="small" type="button" (click)="closed.emit()">
            Volver al editor
          </button>
        </div>
      </div>

      @if (mode() === 'pasted' && pastedReference().length === 0) {
        <div class="mk-diff-paste-box">
          <p>Pega aquí el texto temporal contra el que deseas comparar (no se guarda en IndexedDB):</p>
          <textarea
            class="mk-diff-textarea"
            rows="6"
            placeholder="Pega Markdown temporal…"
            (input)="pastedReference.set($any($event.target).value)"
          ></textarea>
        </div>
      }

      <div #mergeHost class="mk-diff-host" aria-label="Vista de comparación de cambios"></div>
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

    .mk-diff-shell {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--mk-bg);
    }

    .mk-diff-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.65rem;
      padding: 0.55rem 1rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-subtle);
    }

    .mk-diff-legend {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .mk-diff-title {
      font-size: 0.85rem;
      font-weight: 650;
      color: var(--mk-text);
    }

    .mk-diff-select {
      padding: 0.25rem 0.5rem;
      font-size: 0.8rem;
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-sm);
      background: var(--mk-bg);
      color: var(--mk-text);
    }

    .mk-diff-pill {
      font-size: 0.72rem;
      font-weight: 500;
      padding: 0.15rem 0.5rem;
      border-radius: 999px;
      border: 1px solid var(--mk-border-strong);
      color: var(--mk-text-muted);
      background: var(--mk-bg-elevated);
    }

    .mk-diff-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .mk-diff-paste-box {
      padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-elevated);

      p {
        margin: 0 0 0.45rem;
        font-size: 0.82rem;
        color: var(--mk-text-muted);
      }
    }

    .mk-diff-textarea {
      width: 100%;
      padding: 0.5rem;
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-sm);
      background: var(--mk-bg);
      color: var(--mk-text);
      font-family: var(--mk-font-mono);
      font-size: 0.82rem;
    }

    .mk-diff-host {
      flex: 1 1 auto;
      min-height: 0;
      overflow: auto;
    }
  `,
})
export class DiffViewerComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly mergeHost = viewChild.required<ElementRef<HTMLElement>>('mergeHost');

  readonly originalContent = input<string | undefined>(undefined);
  readonly currentContent = input<string>('');
  readonly activeDocumentId = input<string | null>(null);
  readonly allDocuments = input<readonly MarkdownDocument[]>([]);
  readonly dark = input<boolean>(false);

  readonly contentChange = output<string>();
  readonly restoreRequested = output<void>();
  readonly closed = output<void>();

  readonly mode = signal<DiffSourceMode>('original');
  readonly selectedDocId = signal<string>('');
  readonly pastedReference = signal<string>('');

  readonly hasOriginal = computed(() => this.originalContent() !== undefined);

  readonly otherDocuments = computed(() => {
    const activeId = this.activeDocumentId();
    return this.allDocuments().filter((d) => d.id !== activeId);
  });

  readonly effectiveReference = computed<string>(() => {
    const currentMode = this.mode();
    if (currentMode === 'original') {
      return this.originalContent() ?? '';
    }
    if (currentMode === 'document') {
      const target = this.otherDocuments().find((d) => d.id === this.selectedDocId());
      return target?.content ?? this.otherDocuments()[0]?.content ?? '';
    }
    return this.pastedReference();
  });

  private mergeView: MergeView | null = null;
  private isInternalEdit = false;
  private lastDark = false;

  constructor() {
    effect(() => {
      if (!this.hasOriginal() && this.mode() === 'original') {
        const others = this.otherDocuments();
        this.mode.set(others.length > 0 ? 'document' : 'pasted');
        if (others.length > 0 && !this.selectedDocId()) {
          this.selectedDocId.set(others[0].id);
        }
      }
    });

    effect(() => {
      const ref = this.effectiveReference();
      const curr = this.currentContent();
      const isDark = this.dark();
      if (!this.mergeView) {
        return;
      }
      const existingRef = this.mergeView.a.state.doc.toString();
      const existingCurr = this.mergeView.b.state.doc.toString();
      if (existingRef !== ref || this.lastDark !== isDark) {
        this.rebuildMergeView(ref, curr, isDark);
      } else if (existingCurr !== curr && !this.isInternalEdit) {
        this.mergeView.b.dispatch({
          changes: { from: 0, to: existingCurr.length, insert: curr },
        });
      }
    });
  }

  ngAfterViewInit(): void {
    this.rebuildMergeView(this.effectiveReference(), this.currentContent(), this.dark());
    this.destroyRef.onDestroy(() => {
      this.mergeView?.destroy();
      this.mergeView = null;
    });
  }

  onModeChange(next: string): void {
    if (next === 'original' || next === 'document' || next === 'pasted') {
      this.mode.set(next);
      if (next === 'document' && !this.selectedDocId() && this.otherDocuments().length > 0) {
        this.selectedDocId.set(this.otherDocuments()[0].id);
      }
    }
  }

  async pasteTemporaryReference(): Promise<void> {
    if (canReadPlatformClipboard()) {
      try {
        const text = await readPlatformClipboardText();
        if (text) {
          this.pastedReference.set(text);
        }
      } catch {
        // User can paste into textarea manually
      }
    }
  }

  private rebuildMergeView(refDoc: string, curr: string, isDark: boolean): void {
    this.mergeView?.destroy();
    this.lastDark = isDark;

    const baseTheme = EditorView.theme(
      {
        '&': {
          backgroundColor: 'var(--mk-bg)',
          color: 'var(--mk-text)',
          fontSize: '13.5px',
          height: '100%',
        },
        '.cm-scroller': {
          fontFamily: 'var(--mk-font-mono)',
          lineHeight: '1.6',
        },
        '.cm-gutters': {
          backgroundColor: 'var(--mk-bg-subtle)',
          color: 'var(--mk-text-subtle)',
          borderRight: '1px solid var(--mk-border)',
        },
      },
      { dark: isDark },
    );

    const sharedExtensions = [
      lineNumbers(),
      EditorView.lineWrapping,
      markdown({ base: markdownLanguage }),
      baseTheme,
    ];

    this.mergeView = new MergeView({
      parent: this.mergeHost().nativeElement,
      a: {
        doc: refDoc,
        extensions: [...sharedExtensions, EditorState.readOnly.of(true), EditorView.editable.of(false)],
      },
      b: {
        doc: curr,
        extensions: [
          ...sharedExtensions,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              this.isInternalEdit = true;
              this.contentChange.emit(update.state.doc.toString());
              queueMicrotask(() => {
                this.isInternalEdit = false;
              });
            }
          }),
        ],
      },
      highlightChanges: true,
      gutter: true,
      revertControls: 'a-to-b',
    });
  }
}
