import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DocumentHeading } from '../../../core/models/markdown-document.model';

export interface OutlineSectionAction {
  type: 'copy' | 'moveUp' | 'moveDown' | 'promote' | 'demote' | 'delete';
  heading: DocumentHeading;
  index: number;
}

@Component({
  selector: 'mk-toc-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (headings().length > 0) {
      <nav class="mk-toc" aria-label="Navegador estructural del documento">
        <div class="mk-toc__head">
          <span class="mk-toc__title">Estructura</span>
          <span class="mk-toc__count">{{ headings().length }}</span>
        </div>

        @if (headings().length > 4) {
          <input
            type="search"
            class="mk-toc__search"
            placeholder="Filtrar encabezados…"
            aria-label="Filtrar encabezados"
            [value]="filterQuery()"
            (input)="filterQuery.set($any($event.target).value)"
          />
        }

        <ul class="mk-toc__list">
          @for (entry of visibleEntries(); track entry.heading.id) {
            <li
              class="mk-toc__item"
              [class.is-active]="entry.heading.id === activeHeadingId()"
              [style.padding-left.rem]="(entry.heading.level - 1) * 0.55"
            >
              <div class="mk-toc__row">
                @if (entry.hasChildren) {
                  <button
                    type="button"
                    class="mk-toc__fold"
                    [attr.aria-expanded]="!collapsedIds().has(entry.heading.id)"
                    [attr.aria-label]="'Contraer o expandir ' + entry.heading.text"
                    (click)="toggleCollapse(entry.heading.id)"
                  >
                    {{ collapsedIds().has(entry.heading.id) ? '▸' : '▾' }}
                  </button>
                } @else {
                  <span class="mk-toc__lvl" aria-hidden="true">H{{ entry.heading.level }}</span>
                }

                <button
                  type="button"
                  class="mk-toc__link"
                  (click)="headingSelected.emit(entry.heading)"
                  [title]="entry.heading.text + ' (Línea ' + entry.heading.line + ')'"
                >
                  {{ entry.heading.text }}
                </button>

                @if (editable()) {
                  <div class="mk-toc__actions">
                    <button
                      type="button"
                      class="mk-toc__act"
                      title="Subir sección"
                      aria-label="Subir sección"
                      (click)="sectionAction.emit({ type: 'moveUp', heading: entry.heading, index: entry.index })"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      class="mk-toc__act"
                      title="Bajar sección"
                      aria-label="Bajar sección"
                      (click)="sectionAction.emit({ type: 'moveDown', heading: entry.heading, index: entry.index })"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      class="mk-toc__act"
                      title="Subir nivel de encabezado (H-)"
                      aria-label="Subir nivel de encabezado"
                      [disabled]="entry.heading.level <= 1"
                      (click)="sectionAction.emit({ type: 'promote', heading: entry.heading, index: entry.index })"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      class="mk-toc__act"
                      title="Bajar nivel de encabezado (H+)"
                      aria-label="Bajar nivel de encabezado"
                      [disabled]="entry.heading.level >= 6"
                      (click)="sectionAction.emit({ type: 'demote', heading: entry.heading, index: entry.index })"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      class="mk-toc__act"
                      title="Copiar sección Markdown"
                      aria-label="Copiar sección Markdown"
                      (click)="sectionAction.emit({ type: 'copy', heading: entry.heading, index: entry.index })"
                    >
                      ⧉
                    </button>
                    <button
                      type="button"
                      class="mk-toc__act mk-toc__act--danger"
                      title="Eliminar sección"
                      aria-label="Eliminar sección"
                      (click)="sectionAction.emit({ type: 'delete', heading: entry.heading, index: entry.index })"
                    >
                      ×
                    </button>
                  </div>
                }
              </div>
            </li>
          }
        </ul>
      </nav>
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }

    .mk-toc {
      width: 248px;
      height: 100%;
      overflow-y: auto;
      padding: 0.75rem 0.65rem;
      border-left: 1px solid var(--mk-border);
      background: var(--mk-bg-sidebar);
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }

    .mk-toc__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .mk-toc__title {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--mk-text-subtle);
    }

    .mk-toc__count {
      font-size: 0.7rem;
      font-family: var(--mk-font-mono);
      color: var(--mk-text-subtle);
    }

    .mk-toc__search {
      width: 100%;
      padding: 0.3rem 0.5rem;
      font-size: 0.78rem;
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-sm);
      background: var(--mk-bg);
      color: var(--mk-text);
    }

    .mk-toc__list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.12rem;
    }

    .mk-toc__item {
      border-radius: 5px;

      &.is-active {
        background: var(--mk-accent-soft);

        .mk-toc__link {
          color: var(--mk-accent);
          font-weight: 600;
        }
      }
    }

    .mk-toc__row {
      display: flex;
      align-items: center;
      gap: 0.2rem;
      min-width: 0;
    }

    .mk-toc__fold {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--mk-text-subtle);
      font-size: 0.7rem;
      width: 18px;
      height: 22px;
      cursor: pointer;
      flex-shrink: 0;
    }

    .mk-toc__lvl {
      font-family: var(--mk-font-mono);
      font-size: 0.64rem;
      color: var(--mk-text-subtle);
      width: 18px;
      text-align: center;
      flex-shrink: 0;
    }

    .mk-toc__link {
      appearance: none;
      border: 0;
      background: transparent;
      flex: 1 1 auto;
      min-width: 0;
      text-align: left;
      font-family: var(--mk-font-sans);
      font-size: 0.79rem;
      line-height: 1.35;
      color: var(--mk-text-muted);
      padding: 0.24rem 0.25rem;
      border-radius: 4px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &:hover,
      &:focus-visible {
        color: var(--mk-accent);
        outline: none;
      }
    }

    .mk-toc__actions {
      display: flex;
      align-items: center;
      gap: 0.08rem;
      opacity: 0;
      transition: opacity 110ms ease;
      flex-shrink: 0;

      .mk-toc__item:hover &,
      .mk-toc__item:focus-within & {
        opacity: 1;
      }
    }

    .mk-toc__act {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--mk-text-subtle);
      font-size: 0.7rem;
      padding: 0.1rem 0.22rem;
      border-radius: 3px;
      cursor: pointer;

      &:hover:not([disabled]),
      &:focus-visible {
        background: var(--mk-bg-hover);
        color: var(--mk-text);
        outline: none;
      }

      &:disabled {
        opacity: 0.3;
        cursor: not-allowed;
      }
    }

    .mk-toc__act--danger:hover:not([disabled]) {
      color: var(--mk-danger);
    }
  `,
})
export class TocPanelComponent {
  readonly headings = input<readonly DocumentHeading[]>([]);
  readonly activeHeadingId = input<string | null>(null);
  readonly editable = input<boolean>(true);

  readonly headingSelected = output<DocumentHeading>();
  readonly sectionAction = output<OutlineSectionAction>();

  readonly filterQuery = signal('');
  readonly collapsedIds = signal<Set<string>>(new Set());

  readonly visibleEntries = computed(() => {
    const list = this.headings();
    const query = this.filterQuery().trim().toLowerCase();
    const collapsed = this.collapsedIds();

    const entries: { heading: DocumentHeading; index: number; hasChildren: boolean }[] = [];
    let hiddenBelowLevel: number | null = null;

    for (let i = 0; i < list.length; i++) {
      const h = list[i];
      const hasChildren = i + 1 < list.length && list[i + 1].level > h.level;

      if (query) {
        if (h.text.toLowerCase().includes(query)) {
          entries.push({ heading: h, index: i, hasChildren });
        }
        continue;
      }

      if (hiddenBelowLevel !== null) {
        if (h.level > hiddenBelowLevel) {
          continue;
        }
        hiddenBelowLevel = null;
      }

      entries.push({ heading: h, index: i, hasChildren });
      if (hasChildren && collapsed.has(h.id)) {
        hiddenBelowLevel = h.level;
      }
    }

    return entries;
  });

  toggleCollapse(id: string): void {
    this.collapsedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }
}
