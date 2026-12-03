import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { DOCUMENT_TEMPLATES } from '../../../core/models/document-template.model';
import { MarkdownDocument, SortOrder } from '../../../core/models/markdown-document.model';
import { getDaysRemaining, isExpiringSoon } from '../../../core/retention/retention-policy';

@Component({
  selector: 'mk-notebook-sidebar',
  standalone: true,
  imports: [AtralumeButton, AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="mk-sidebar" aria-label="Libreta local de documentos">
      <div class="mk-sidebar__header">
        <div class="mk-sidebar__heading-row">
          <h2 class="mk-sidebar__title">Libreta local</h2>
          <span class="mk-sidebar__count" [attr.aria-label]="documents().length + ' documentos'">
            {{ documents().length }}
          </span>
        </div>

        <div class="mk-sidebar__new-wrap">
          <button
            atrButton
            appearance="filled"
            size="small"
            fullWidth
            type="button"
            (click)="toggleTemplateMenu()"
            [attr.aria-expanded]="templateMenuOpen()"
          >
            <atr-icon name="mk-plus" />
            Nuevo documento
          </button>

          @if (templateMenuOpen()) {
            <div class="mk-template-menu" role="menu" aria-label="Elegir plantilla">
              @for (tpl of templates; track tpl.id) {
                <button
                  type="button"
                  role="menuitem"
                  class="mk-template-item"
                  (click)="onCreateTemplate(tpl.id)"
                >
                  <span class="mk-template-name">{{ tpl.name }}</span>
                  <span class="mk-template-desc">{{ tpl.description }}</span>
                </button>
              }
            </div>
          }
        </div>
      </div>

      <div class="mk-sidebar__controls">
        <label class="mk-sr-only" for="mk-sidebar-filter">Filtrar documentos</label>
        <input
          id="mk-sidebar-filter"
          type="search"
          class="mk-sidebar__input"
          placeholder="Filtrar por título o contenido…"
          [value]="query()"
          (input)="queryChange.emit($any($event.target).value)"
        />

        <label class="mk-sr-only" for="mk-sidebar-sort">Ordenar documentos</label>
        <select
          id="mk-sidebar-sort"
          class="mk-sidebar__select"
          [value]="sortOrder()"
          (change)="sortOrderChange.emit($any($event.target).value)"
        >
          <option value="updatedDesc">Más recientes</option>
          <option value="updatedAsc">Más antiguos</option>
          <option value="titleAsc">Título (A–Z)</option>
          <option value="expiresAsc">Próximos a vencer</option>
        </select>
      </div>

      <div class="mk-sidebar__list" role="list">
        @if (documents().length === 0) {
          <div class="mk-sidebar__empty">
            <p>No hay documentos visibles.</p>
            <p class="mk-sidebar__empty-hint">
              Crea uno desde una plantilla o importa un archivo <code>.md</code>.
            </p>
          </div>
        } @else {
          @for (doc of documents(); track doc.id) {
            <div
              class="mk-doc-item"
              role="listitem"
              [class.mk-doc-item--active]="doc.id === activeDocumentId()"
              [class.mk-doc-item--expiring]="checkExpiringSoon(doc)"
            >
              @if (renamingId() === doc.id) {
                <form class="mk-rename-form" (submit)="submitRename($event, doc.id)">
                  <input
                    type="text"
                    class="mk-rename-input"
                    aria-label="Nuevo título del documento"
                    [value]="renameDraft()"
                    (input)="renameDraft.set($any($event.target).value)"
                    (keydown.escape)="cancelRename()"
                    autofocus
                  />
                  <button type="submit" class="mk-inline-btn">OK</button>
                  <button type="button" class="mk-inline-btn" (click)="cancelRename()">Esc</button>
                </form>
              } @else {
                <button
                  type="button"
                  class="mk-doc-main"
                  [attr.aria-current]="doc.id === activeDocumentId() ? 'page' : null"
                  (click)="documentSelect.emit(doc.id)"
                >
                  <span class="mk-doc-title">{{ doc.title }}</span>
                  <span class="mk-doc-meta">
                    <span>{{ formatUpdated(doc.updatedAt) }}</span>
                    @if (checkExpiringSoon(doc)) {
                      <span class="mk-expiring-badge" title="Expira pronto; descárgalo si deseas conservarlo">
                        Vence en {{ daysLeft(doc) }}d
                      </span>
                    } @else {
                      <span class="mk-ttl-hint">{{ daysLeft(doc) }}d restantes</span>
                    }
                  </span>
                </button>

                <div class="mk-doc-actions">
                  @if (checkExpiringSoon(doc)) {
                    <button
                      atrIconButton
                      size="small"
                      type="button"
                      aria-label="Descargar antes de que expire"
                      title="Descargar antes de que expire"
                      (click)="downloadRequested.emit(doc)"
                    >
                      <atr-icon name="mk-download" />
                    </button>
                  }
                  <button
                    atrIconButton
                    size="small"
                    type="button"
                    aria-label="Renombrar documento"
                    title="Renombrar"
                    (click)="startRename(doc)"
                  >
                    <atr-icon name="mk-edit" />
                  </button>
                  <button
                    atrIconButton
                    size="small"
                    type="button"
                    aria-label="Eliminar documento"
                    title="Eliminar"
                    (click)="deleteRequested.emit(doc)"
                  >
                    <atr-icon name="mk-trash" />
                  </button>
                </div>
              }
            </div>
          }
        }
      </div>

      <div class="mk-sidebar__footer">
        <span>Retención local máxima: 30 días</span>
      </div>
    </aside>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }

    .mk-sidebar {
      display: flex;
      flex-direction: column;
      height: 100%;
      width: 280px;
      background: var(--mk-bg-sidebar);
      border-right: 1px solid var(--mk-border);
      min-height: 0;
    }

    .mk-sidebar__header {
      padding: 0.75rem 0.85rem 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }

    .mk-sidebar__heading-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .mk-sidebar__title {
      margin: 0;
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--mk-text-muted);
    }

    .mk-sidebar__count {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      background: var(--mk-bg-hover);
      color: var(--mk-text-muted);
    }

    .mk-sidebar__new-wrap {
      position: relative;
    }

    .mk-template-menu {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      right: 0;
      z-index: 40;
      background: var(--mk-bg-elevated);
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-md);
      box-shadow: var(--mk-shadow-md);
      padding: 0.3rem;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .mk-template-item {
      appearance: none;
      border: 0;
      background: transparent;
      text-align: left;
      padding: 0.45rem 0.6rem;
      border-radius: var(--mk-radius-sm);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      color: var(--mk-text);

      &:hover,
      &:focus-visible {
        background: var(--mk-bg-hover);
        outline: none;
      }
    }

    .mk-template-name {
      font-size: 0.83rem;
      font-weight: 600;
    }

    .mk-template-desc {
      font-size: 0.73rem;
      color: var(--mk-text-muted);
      line-height: 1.3;
    }

    .mk-sidebar__controls {
      padding: 0.35rem 0.85rem 0.65rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      border-bottom: 1px solid var(--mk-border);
    }

    .mk-sidebar__input,
    .mk-sidebar__select {
      width: 100%;
      padding: 0.38rem 0.6rem;
      font-size: 0.82rem;
      font-family: var(--mk-font-sans);
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-sm);
      background: var(--mk-bg);
      color: var(--mk-text);
    }

    .mk-sidebar__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 0.45rem 0.55rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .mk-sidebar__empty {
      padding: 1.5rem 0.75rem;
      text-align: center;
      color: var(--mk-text-muted);
      font-size: 0.83rem;
    }

    .mk-sidebar__empty-hint {
      font-size: 0.76rem;
      color: var(--mk-text-subtle);
    }

    .mk-doc-item {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      border-radius: var(--mk-radius-sm);
      border: 1px solid transparent;
      padding: 0.2rem 0.25rem;
      transition: background 110ms ease, border-color 110ms ease;

      &:hover {
        background: var(--mk-bg-hover);
      }

      &.mk-doc-item--active {
        background: var(--mk-accent-soft);
        border-color: color-mix(in srgb, var(--mk-accent) 35%, transparent);
      }

      &.mk-doc-item--expiring {
        border-left: 3px solid var(--mk-warning);
      }
    }

    .mk-doc-main {
      appearance: none;
      border: 0;
      background: transparent;
      flex: 1 1 auto;
      min-width: 0;
      text-align: left;
      padding: 0.3rem 0.35rem;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      color: var(--mk-text);
    }

    .mk-doc-title {
      font-size: 0.85rem;
      font-weight: 560;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .mk-doc-meta {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 0.71rem;
      color: var(--mk-text-subtle);
    }

    .mk-expiring-badge {
      background: color-mix(in srgb, var(--mk-warning) 18%, transparent);
      color: var(--mk-warning);
      font-weight: 650;
      padding: 0.05rem 0.35rem;
      border-radius: 4px;
    }

    .mk-doc-actions {
      display: flex;
      align-items: center;
      opacity: 0.75;
      flex-shrink: 0;

      .mk-doc-item:hover &,
      .mk-doc-item--active & {
        opacity: 1;
      }
    }

    .mk-rename-form {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      width: 100%;
      padding: 0.25rem;
    }

    .mk-rename-input {
      flex: 1 1 auto;
      min-width: 0;
      padding: 0.28rem 0.45rem;
      font-size: 0.82rem;
      border: 1px solid var(--mk-accent);
      border-radius: 4px;
      background: var(--mk-bg);
      color: var(--mk-text);
    }

    .mk-inline-btn {
      appearance: none;
      border: 1px solid var(--mk-border-strong);
      background: var(--mk-bg-elevated);
      color: var(--mk-text);
      font-size: 0.72rem;
      padding: 0.25rem 0.4rem;
      border-radius: 4px;
      cursor: pointer;
    }

    .mk-sidebar__footer {
      padding: 0.55rem 0.85rem;
      border-top: 1px solid var(--mk-border);
      font-size: 0.72rem;
      color: var(--mk-text-subtle);
    }

    .mk-sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      border: 0;
    }
  `,
})
export class NotebookSidebarComponent {
  protected readonly templates = DOCUMENT_TEMPLATES;

  readonly documents = input<readonly MarkdownDocument[]>([]);
  readonly activeDocumentId = input<string | null>(null);
  readonly query = input<string>('');
  readonly sortOrder = input<SortOrder>('updatedDesc');

  readonly createFromTemplate = output<string>();
  readonly documentSelect = output<string>();
  readonly renameSubmitted = output<{ id: string; title: string }>();
  readonly deleteRequested = output<MarkdownDocument>();
  readonly downloadRequested = output<MarkdownDocument>();
  readonly queryChange = output<string>();
  readonly sortOrderChange = output<SortOrder>();

  readonly templateMenuOpen = signal(false);
  readonly renamingId = signal<string | null>(null);
  readonly renameDraft = signal('');

  toggleTemplateMenu(): void {
    this.templateMenuOpen.update((v) => !v);
  }

  onCreateTemplate(templateId: string): void {
    this.templateMenuOpen.set(false);
    this.createFromTemplate.emit(templateId);
  }

  startRename(doc: MarkdownDocument): void {
    this.renamingId.set(doc.id);
    this.renameDraft.set(doc.title);
  }

  cancelRename(): void {
    this.renamingId.set(null);
    this.renameDraft.set('');
  }

  submitRename(event: Event, id: string): void {
    event.preventDefault();
    const title = this.renameDraft().trim();
    if (title) {
      this.renameSubmitted.emit({ id, title });
    }
    this.cancelRename();
  }

  checkExpiringSoon(doc: MarkdownDocument): boolean {
    return isExpiringSoon(doc);
  }

  daysLeft(doc: MarkdownDocument): number {
    return getDaysRemaining(doc);
  }

  formatUpdated(timestamp: number): string {
    const diffMs = Date.now() - timestamp;
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) {
      return 'Ahora';
    }
    if (mins < 60) {
      return `Hace ${mins}m`;
    }
    const hours = Math.floor(mins / 60);
    if (hours < 24) {
      return `Hace ${hours}h`;
    }
    return new Date(timestamp).toLocaleDateString('es', { month: 'short', day: 'numeric' });
  }
}
