import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import {
  HighlightSegment,
  searchDocuments,
  splitHighlightSegments,
} from '../../../core/markdown/search.engine';
import { MarkdownDocument, SearchMatch } from '../../../core/models/markdown-document.model';

@Component({
  selector: 'mk-global-search-modal',
  standalone: true,
  imports: [AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="mk-search-backdrop"
        role="presentation"
        (click)="closed.emit()"
        (keydown.escape)="closed.emit()"
      >
        <div
          class="mk-search-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Buscar en toda la libreta"
          (click)="$event.stopPropagation()"
        >
          <div class="mk-search-input-row">
            <atr-icon name="mk-search" />
            <input
              type="search"
              class="mk-search-input"
              placeholder="Buscar hallazgos, títulos o contenido en la libreta local…"
              aria-label="Buscar en documentos"
              [value]="query()"
              (input)="query.set($any($event.target).value)"
              autofocus
            />
            <button atrIconButton size="small" type="button" aria-label="Cerrar búsqueda" (click)="closed.emit()">
              <atr-icon name="mk-close" />
            </button>
          </div>

          <div class="mk-search-results" role="listbox" aria-label="Resultados de búsqueda">
            @if (!query().trim()) {
              <p class="mk-search-empty">
                Escribe un término para buscar en todos los documentos locales vigentes.
              </p>
            } @else if (matches().length === 0) {
              <p class="mk-search-empty">
                Sin coincidencias para «{{ query() }}».
              </p>
            } @else {
              @for (match of matches(); track match.documentId + ':' + match.line + ':' + match.matchType) {
                <button
                  type="button"
                  role="option"
                  class="mk-search-item"
                  (click)="onSelectMatch(match)"
                >
                  <div class="mk-search-item-head">
                    <span class="mk-search-doc">{{ match.documentTitle }}</span>
                    <span class="mk-search-meta">
                      {{ match.matchType === 'title' ? 'Título' : 'Línea ' + match.line }}
                    </span>
                  </div>
                  <div class="mk-search-snippet">
                    @for (seg of highlight(match.snippet); track $index) {
                      @if (seg.highlighted) {
                        <mark class="mk-search-hit">{{ seg.text }}</mark>
                      } @else {
                        <span>{{ seg.text }}</span>
                      }
                    }
                  </div>
                </button>
              }
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .mk-search-backdrop {
      position: fixed;
      inset: 0;
      z-index: 950;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 8vh 1rem 1rem;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(2px);
    }

    .mk-search-dialog {
      width: min(640px, 100%);
      max-height: 72vh;
      display: flex;
      flex-direction: column;
      background: var(--mk-bg-elevated);
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-lg);
      box-shadow: var(--mk-shadow-md);
      overflow: hidden;
    }

    .mk-search-input-row {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.7rem 0.9rem;
      border-bottom: 1px solid var(--mk-border);
      color: var(--mk-text-muted);
    }

    .mk-search-input {
      flex: 1 1 auto;
      border: 0;
      background: transparent;
      color: var(--mk-text);
      font-family: var(--mk-font-sans);
      font-size: 0.95rem;
      outline: none;
    }

    .mk-search-results {
      overflow-y: auto;
      padding: 0.45rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .mk-search-empty {
      margin: 0;
      padding: 1.5rem 1rem;
      text-align: center;
      font-size: 0.86rem;
      color: var(--mk-text-muted);
    }

    .mk-search-item {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      text-align: left;
      padding: 0.55rem 0.7rem;
      border-radius: var(--mk-radius-sm);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;

      &:hover,
      &:focus-visible {
        background: var(--mk-bg-hover);
        border-color: var(--mk-border);
        outline: none;
      }
    }

    .mk-search-item-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .mk-search-doc {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--mk-text);
    }

    .mk-search-meta {
      font-size: 0.72rem;
      color: var(--mk-text-subtle);
      font-family: var(--mk-font-mono);
    }

    .mk-search-snippet {
      font-size: 0.8rem;
      color: var(--mk-text-muted);
      font-family: var(--mk-font-mono);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .mk-search-hit {
      background: color-mix(in srgb, var(--mk-warning) 35%, transparent);
      color: var(--mk-text);
      border-radius: 2px;
      padding: 0 2px;
    }
  `,
})
export class GlobalSearchModalComponent {
  readonly open = input<boolean>(false);
  readonly documents = input<readonly MarkdownDocument[]>([]);

  readonly matchSelected = output<SearchMatch>();
  readonly closed = output<void>();

  readonly query = signal('');

  readonly matches = computed(() => searchDocuments(this.documents(), this.query()));

  highlight(text: string): HighlightSegment[] {
    return splitHighlightSegments(text, this.query());
  }

  onSelectMatch(match: SearchMatch): void {
    this.matchSelected.emit(match);
    this.closed.emit();
  }
}
