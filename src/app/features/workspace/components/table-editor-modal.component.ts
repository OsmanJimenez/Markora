import { canReadPlatformClipboard, readPlatformClipboardText } from '../../../core/io/platform-clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import {
  ParsedMarkdownTable,
  TableAlignment,
  parseTsvToTable,
  serializeMarkdownTable,
} from '../../../core/markdown/table-model';

@Component({
  selector: 'mk-table-editor-modal',
  standalone: true,
  imports: [AtralumeButton, AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="mk-te-backdrop"
        role="presentation"
        (click)="cancelled.emit()"
        (keydown.escape)="cancelled.emit()"
      >
        <div
          class="mk-te-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mk-te-title"
          (click)="$event.stopPropagation()"
        >
          <header class="mk-te-head">
            <div>
              <h2 id="mk-te-title">
                {{ initialTable() ? 'Editar tabla Markdown' : 'Nueva tabla Markdown' }}
              </h2>
              <p class="mk-te-sub">
                {{ headers().length }} columnas · {{ rows().length }} filas · Usa Enter para bajar o crear fila nueva
              </p>
            </div>
            <button atrIconButton size="small" type="button" aria-label="Cerrar editor de tabla" (click)="cancelled.emit()">
              <atr-icon name="mk-close" />
            </button>
          </header>

          <div class="mk-te-toolbar">
            <div class="mk-te-stepper" role="group" aria-label="Cantidad de filas">
              <span class="mk-te-stepper__label">Filas</span>
              <button
                type="button"
                class="mk-mini-btn"
                [disabled]="rows().length <= 1"
                aria-label="Quitar última fila"
                (click)="setRowCount(rows().length - 1)"
              >
                −
              </button>
              <span class="mk-te-stepper__val">{{ rows().length }}</span>
              <button
                type="button"
                class="mk-mini-btn"
                aria-label="Agregar fila"
                (click)="addRow()"
              >
                +
              </button>
            </div>

            <div class="mk-te-stepper" role="group" aria-label="Cantidad de columnas">
              <span class="mk-te-stepper__label">Columnas</span>
              <button
                type="button"
                class="mk-mini-btn"
                [disabled]="headers().length <= 1"
                aria-label="Quitar última columna"
                (click)="setColumnCount(headers().length - 1)"
              >
                −
              </button>
              <span class="mk-te-stepper__val">{{ headers().length }}</span>
              <button
                type="button"
                class="mk-mini-btn"
                aria-label="Agregar columna"
                (click)="addColumn()"
              >
                +
              </button>
            </div>

            @if (!initialTable()) {
              <div class="mk-te-presets" role="group" aria-label="Tamaños rápidos">
                <button type="button" class="mk-mini-btn" (click)="applySizePreset(2, 2)">2×2</button>
                <button type="button" class="mk-mini-btn" (click)="applySizePreset(3, 3)">3×3</button>
                <button type="button" class="mk-mini-btn" (click)="applySizePreset(4, 4)">4×4</button>
                <button type="button" class="mk-mini-btn" (click)="applySizePreset(5, 3)">5×3</button>
              </div>
            }

            <button atrButton appearance="outlined" size="small" type="button" (click)="pasteTsvFromClipboard()">
              Importar TSV
            </button>
            <button
              atrButton
              appearance="text"
              size="small"
              type="button"
              (click)="showPreview.set(!showPreview())"
            >
              {{ showPreview() ? 'Ocultar Markdown' : 'Ver Markdown' }}
            </button>
          </div>

          <div #gridWrap class="mk-te-grid-wrap" (paste)="onGridPaste($event)">
            <table class="mk-te-table" aria-label="Celdas de tabla Markdown">
              <thead>
                <tr>
                  <th class="mk-te-row-ctl-col" aria-label="Controles de fila">#</th>
                  @for (header of headers(); track $index; let colIdx = $index) {
                    <th>
                      <div class="mk-te-col-tools">
                        <button
                          type="button"
                          class="mk-mini-btn"
                          [disabled]="colIdx === 0"
                          title="Mover columna a la izquierda"
                          aria-label="Mover columna a la izquierda"
                          (click)="moveColumn(colIdx, -1)"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          class="mk-mini-btn"
                          title="Alineación de columna"
                          (click)="cycleAlignment(colIdx)"
                        >
                          {{ alignmentLabel(alignments()[colIdx]) }}
                        </button>
                        <button
                          type="button"
                          class="mk-mini-btn"
                          [disabled]="colIdx === headers().length - 1"
                          title="Mover columna a la derecha"
                          aria-label="Mover columna a la derecha"
                          (click)="moveColumn(colIdx, 1)"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          class="mk-mini-btn mk-mini-btn--danger"
                          [disabled]="headers().length <= 1"
                          title="Eliminar columna"
                          aria-label="Eliminar columna"
                          (click)="removeColumn(colIdx)"
                        >
                          ×
                        </button>
                      </div>
                      <input
                        type="text"
                        class="mk-te-input mk-te-input--head"
                        [attr.data-cell]="'-1:' + colIdx"
                        [attr.aria-label]="'Encabezado columna ' + (colIdx + 1)"
                        [value]="header"
                        (input)="updateHeader(colIdx, $any($event.target).value)"
                        (keydown)="onCellKeyDown($event, -1, colIdx)"
                      />
                    </th>
                  }
                  <th class="mk-te-add-col-head">
                    <button
                      type="button"
                      class="mk-add-col-btn"
                      title="Agregar columna al final"
                      aria-label="Agregar columna al final"
                      (click)="addColumnAndFocus()"
                    >
                      + Col
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track $index; let rowIdx = $index) {
                  <tr>
                    <td class="mk-te-row-ctl">
                      <button
                        type="button"
                        class="mk-mini-btn"
                        [disabled]="rowIdx === 0"
                        title="Subir fila"
                        aria-label="Subir fila"
                        (click)="moveRow(rowIdx, -1)"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        class="mk-mini-btn"
                        [disabled]="rowIdx === rows().length - 1"
                        title="Bajar fila"
                        aria-label="Bajar fila"
                        (click)="moveRow(rowIdx, 1)"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        class="mk-mini-btn mk-mini-btn--danger"
                        title="Eliminar fila"
                        aria-label="Eliminar fila"
                        (click)="removeRow(rowIdx)"
                      >
                        ×
                      </button>
                    </td>
                    @for (cell of row; track $index; let colIdx = $index) {
                      <td>
                        <input
                          type="text"
                          class="mk-te-input"
                          [attr.data-cell]="rowIdx + ':' + colIdx"
                          [style.text-align]="alignments()[colIdx] === 'none' ? 'left' : alignments()[colIdx]"
                          [attr.aria-label]="'Fila ' + (rowIdx + 1) + ', columna ' + (colIdx + 1)"
                          [value]="cell"
                          (input)="updateCell(rowIdx, colIdx, $any($event.target).value)"
                          (keydown)="onCellKeyDown($event, rowIdx, colIdx)"
                        />
                      </td>
                    }
                    <td class="mk-te-add-col-cell"></td>
                  </tr>
                }
              </tbody>
            </table>

            <button
              type="button"
              class="mk-add-row-bar"
              (click)="addRowAndFocus()"
            >
              + Agregar nueva fila
            </button>
          </div>

          @if (showPreview()) {
            <div class="mk-te-preview">
              <div class="mk-te-preview-label">Markdown GFM resultante</div>
              <pre><code>{{ generatedMarkdown() }}</code></pre>
            </div>
          }

          @if (statusNote(); as note) {
            <div class="mk-te-note" role="status">{{ note }}</div>
          }

          <footer class="mk-te-footer">
            <button atrButton appearance="outlined" size="small" type="button" (click)="cancelled.emit()">
              Cancelar
            </button>
            <button atrButton appearance="filled" size="small" type="button" (click)="onApply()">
              Aplicar tabla al Markdown
            </button>
          </footer>
        </div>
      </div>
    }
  `,
  styles: `
    .mk-te-backdrop {
      position: fixed;
      inset: 0;
      z-index: 980;
      display: grid;
      place-items: center;
      padding: 1rem;
      background: rgba(15, 23, 42, 0.5);
      backdrop-filter: blur(2px);
    }

    .mk-te-dialog {
      width: min(960px, 100%);
      max-height: 88vh;
      display: flex;
      flex-direction: column;
      background: var(--mk-bg-elevated);
      color: var(--mk-text);
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-lg);
      box-shadow: var(--mk-shadow-md);
      overflow: hidden;
    }

    .mk-te-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.85rem 1.15rem;
      border-bottom: 1px solid var(--mk-border);

      h2 {
        margin: 0;
        font-size: 1rem;
        font-weight: 650;
      }
    }

    .mk-te-sub {
      margin: 0.15rem 0 0;
      font-size: 0.76rem;
      color: var(--mk-text-subtle);
    }

    .mk-te-toolbar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 0.55rem 1.15rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-subtle);
    }

    .mk-te-stepper {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.18rem 0.45rem;
      border: 1px solid var(--mk-border-strong);
      border-radius: var(--mk-radius-sm);
      background: var(--mk-bg-elevated);
      font-size: 0.76rem;
    }

    .mk-te-stepper__label {
      color: var(--mk-text-muted);
      font-weight: 550;
    }

    .mk-te-stepper__val {
      min-width: 18px;
      text-align: center;
      font-family: var(--mk-font-mono);
      font-weight: 650;
    }

    .mk-te-presets {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
    }

    .mk-te-grid-wrap {
      flex: 1 1 auto;
      overflow: auto;
      padding: 0.9rem 1.15rem;
    }

    .mk-te-table {
      width: 100%;
      border-collapse: collapse;

      th,
      td {
        border: 1px solid var(--mk-border-strong);
        padding: 0.3rem;
        vertical-align: middle;
      }

      th {
        background: var(--mk-bg-subtle);
      }
    }

    .mk-te-row-ctl-col {
      width: 82px;
      text-align: center;
      font-size: 0.72rem;
      color: var(--mk-text-subtle);
    }

    .mk-te-add-col-head,
    .mk-te-add-col-cell {
      width: 58px;
      text-align: center;
      background: var(--mk-bg-subtle);
    }

    .mk-add-col-btn {
      appearance: none;
      border: 1px dashed var(--mk-border-strong);
      background: transparent;
      color: var(--mk-accent);
      font-size: 0.73rem;
      font-weight: 600;
      padding: 0.35rem 0.45rem;
      border-radius: 5px;
      cursor: pointer;

      &:hover {
        background: var(--mk-accent-soft);
        border-color: var(--mk-accent);
      }
    }

    .mk-add-row-bar {
      width: 100%;
      margin-top: 0.45rem;
      appearance: none;
      border: 1px dashed var(--mk-border-strong);
      background: var(--mk-bg-subtle);
      color: var(--mk-accent);
      font-family: var(--mk-font-sans);
      font-size: 0.8rem;
      font-weight: 600;
      padding: 0.42rem;
      border-radius: var(--mk-radius-sm);
      cursor: pointer;

      &:hover {
        background: var(--mk-accent-soft);
        border-color: var(--mk-accent);
      }
    }

    .mk-te-row-ctl {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.15rem;
    }

    .mk-te-col-tools {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.2rem;
      margin-bottom: 0.28rem;
    }

    .mk-mini-btn {
      appearance: none;
      border: 1px solid var(--mk-border-strong);
      background: var(--mk-bg);
      color: var(--mk-text-muted);
      font-size: 0.7rem;
      padding: 0.1rem 0.34rem;
      border-radius: 4px;
      cursor: pointer;

      &:hover:not([disabled]) {
        border-color: var(--mk-accent);
        color: var(--mk-accent);
      }

      &:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
    }

    .mk-mini-btn--danger:hover:not([disabled]) {
      border-color: var(--mk-danger);
      color: var(--mk-danger);
    }

    .mk-te-input {
      width: 100%;
      min-width: 110px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--mk-text);
      font-family: var(--mk-font-sans);
      font-size: 0.85rem;
      padding: 0.32rem 0.42rem;
      border-radius: 4px;

      &:focus {
        outline: none;
        border-color: var(--mk-accent);
        background: var(--mk-bg);
      }
    }

    .mk-te-input--head {
      font-weight: 650;
    }

    .mk-te-preview {
      border-top: 1px solid var(--mk-border);
      background: var(--mk-bg-subtle);
      padding: 0.65rem 1.15rem;
      max-height: 180px;
      overflow: auto;

      pre {
        margin: 0.3rem 0 0;
        font-family: var(--mk-font-mono);
        font-size: 0.78rem;
        line-height: 1.5;
      }
    }

    .mk-te-preview-label {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--mk-text-subtle);
    }

    .mk-te-note {
      padding: 0.35rem 1.15rem;
      font-size: 0.78rem;
      color: var(--mk-accent);
      background: var(--mk-accent-soft);
    }

    .mk-te-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      padding: 0.75rem 1.15rem;
      border-top: 1px solid var(--mk-border);
    }
  `,
})
export class TableEditorModalComponent {
  private readonly gridWrap = viewChild<ElementRef<HTMLElement>>('gridWrap');

  readonly open = input<boolean>(false);
  readonly initialTable = input<ParsedMarkdownTable | null>(null);

  readonly applied = output<{ markdown: string; startLine?: number; endLine?: number }>();
  readonly cancelled = output<void>();

  readonly headers = signal<string[]>(['Columna 1', 'Columna 2', 'Columna 3']);
  readonly alignments = signal<TableAlignment[]>(['none', 'none', 'none']);
  readonly rows = signal<string[][]>([
    ['', '', ''],
    ['', '', ''],
  ]);
  readonly showPreview = signal(false);
  readonly statusNote = signal<string | null>(null);

  readonly generatedMarkdown = computed(() =>
    serializeMarkdownTable({
      headers: this.headers(),
      alignments: this.alignments(),
      rows: this.rows(),
    }),
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      this.statusNote.set(null);
      const table = this.initialTable();
      if (table) {
        this.headers.set([...table.headers]);
        this.alignments.set([...table.alignments]);
        this.rows.set(table.rows.length > 0 ? table.rows.map((r) => [...r]) : [table.headers.map(() => '')]);
      } else {
        this.headers.set(['Columna 1', 'Columna 2', 'Columna 3']);
        this.alignments.set(['none', 'none', 'none']);
        this.rows.set([
          ['', '', ''],
          ['', '', ''],
        ]);
      }
    });
  }

  applySizePreset(rowCount: number, colCount: number): void {
    this.setColumnCount(colCount);
    this.setRowCount(rowCount);
  }

  setRowCount(target: number): void {
    const safe = Math.max(1, target);
    const colCount = this.headers().length;
    this.rows.update((grid) => {
      if (grid.length === safe) {
        return grid;
      }
      if (grid.length > safe) {
        return grid.slice(0, safe);
      }
      const extra = Array.from({ length: safe - grid.length }, () =>
        Array.from({ length: colCount }, () => ''),
      );
      return [...grid, ...extra];
    });
  }

  setColumnCount(target: number): void {
    const safe = Math.max(1, target);
    const current = this.headers().length;
    if (current === safe) {
      return;
    }
    if (current > safe) {
      this.headers.update((h) => h.slice(0, safe));
      this.alignments.update((a) => a.slice(0, safe));
      this.rows.update((grid) => grid.map((r) => r.slice(0, safe)));
    } else {
      const addCount = safe - current;
      this.headers.update((h) => [
        ...h,
        ...Array.from({ length: addCount }, (_, i) => `Columna ${current + i + 1}`),
      ]);
      this.alignments.update((a) => [...a, ...Array.from({ length: addCount }, () => 'none' as const)]);
      this.rows.update((grid) => grid.map((r) => [...r, ...Array.from({ length: addCount }, () => '')]));
    }
  }

  updateHeader(colIdx: number, value: string): void {
    this.headers.update((list) => list.map((h, i) => (i === colIdx ? value : h)));
  }

  updateCell(rowIdx: number, colIdx: number, value: string): void {
    this.rows.update((grid) =>
      grid.map((row, r) => (r === rowIdx ? row.map((c, col) => (col === colIdx ? value : c)) : row)),
    );
  }

  addRow(): void {
    const empty = this.headers().map(() => '');
    this.rows.update((grid) => [...grid, empty]);
  }

  addRowAndFocus(colIdx = 0): void {
    const nextRowIdx = this.rows().length;
    this.addRow();
    setTimeout(() => this.focusCell(nextRowIdx, colIdx), 15);
  }

  removeRow(rowIdx: number): void {
    this.rows.update((grid) => grid.filter((_, i) => i !== rowIdx));
  }

  moveRow(rowIdx: number, delta: -1 | 1): void {
    const target = rowIdx + delta;
    this.rows.update((grid) => {
      if (target < 0 || target >= grid.length) {
        return grid;
      }
      const copy = [...grid];
      [copy[rowIdx], copy[target]] = [copy[target], copy[rowIdx]];
      return copy;
    });
  }

  addColumn(): void {
    const nextIdx = this.headers().length + 1;
    this.headers.update((h) => [...h, `Columna ${nextIdx}`]);
    this.alignments.update((a) => [...a, 'none']);
    this.rows.update((grid) => grid.map((r) => [...r, '']));
  }

  addColumnAndFocus(): void {
    const nextColIdx = this.headers().length;
    this.addColumn();
    setTimeout(() => this.focusCell(-1, nextColIdx), 15);
  }

  removeColumn(colIdx: number): void {
    if (this.headers().length <= 1) {
      return;
    }
    this.headers.update((h) => h.filter((_, i) => i !== colIdx));
    this.alignments.update((a) => a.filter((_, i) => i !== colIdx));
    this.rows.update((grid) => grid.map((r) => r.filter((_, i) => i !== colIdx)));
  }

  moveColumn(colIdx: number, delta: -1 | 1): void {
    const target = colIdx + delta;
    if (target < 0 || target >= this.headers().length) {
      return;
    }
    const swap = <T>(arr: T[]): T[] => {
      const copy = [...arr];
      [copy[colIdx], copy[target]] = [copy[target], copy[colIdx]];
      return copy;
    };
    this.headers.update(swap);
    this.alignments.update(swap);
    this.rows.update((grid) => grid.map(swap));
  }

  onCellKeyDown(event: KeyboardEvent, rowIdx: number, colIdx: number): void {
    const rowCount = this.rows().length;
    const colCount = this.headers().length;

    if (event.key === 'Enter') {
      event.preventDefault();
      if (rowIdx === rowCount - 1) {
        this.addRowAndFocus(colIdx);
      } else {
        this.focusCell(rowIdx + 1, colIdx);
      }
    } else if (event.key === 'ArrowDown') {
      if (rowIdx < rowCount - 1) {
        event.preventDefault();
        this.focusCell(rowIdx + 1, colIdx);
      }
    } else if (event.key === 'ArrowUp') {
      if (rowIdx > -1) {
        event.preventDefault();
        this.focusCell(rowIdx - 1, colIdx);
      }
    } else if (event.key === 'Tab' && !event.shiftKey && rowIdx === rowCount - 1 && colIdx === colCount - 1) {
      event.preventDefault();
      this.addRowAndFocus(0);
    }
  }

  private focusCell(rowIdx: number, colIdx: number): void {
    const host = this.gridWrap()?.nativeElement;
    const inputEl = host?.querySelector<HTMLInputElement>(`input[data-cell="${rowIdx}:${colIdx}"]`);
    inputEl?.focus();
    inputEl?.select();
  }

  cycleAlignment(colIdx: number): void {
    const order: TableAlignment[] = ['none', 'left', 'center', 'right'];
    this.alignments.update((list) =>
      list.map((align, i) =>
        i === colIdx ? order[(order.indexOf(align) + 1) % order.length] : align,
      ),
    );
  }

  alignmentLabel(align: TableAlignment): string {
    switch (align) {
      case 'left':
        return 'Izq';
      case 'center':
        return 'Cen';
      case 'right':
        return 'Der';
      default:
        return 'Auto';
    }
  }

  onGridPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (!text.includes('\t') || !text.includes('\n')) {
      return;
    }
    const parsed = parseTsvToTable(text);
    if (!parsed) {
      return;
    }
    event.preventDefault();
    this.headers.set(parsed.headers);
    this.alignments.set(parsed.alignments);
    this.rows.set(parsed.rows);
    this.statusNote.set(`Datos tabulares importados (${parsed.headers.length}×${parsed.rows.length}).`);
  }

  async pasteTsvFromClipboard(): Promise<void> {
    if (!canReadPlatformClipboard()) {
      this.statusNote.set('Usa Ctrl+V directamente sobre la tabla para pegar datos TSV.');
      return;
    }
    try {
      const text = await readPlatformClipboardText();
      const parsed = parseTsvToTable(text);
      if (!parsed) {
        this.statusNote.set('El portapapeles no contiene datos tabulares TSV válidos.');
        return;
      }
      this.headers.set(parsed.headers);
      this.alignments.set(parsed.alignments);
      this.rows.set(parsed.rows);
      this.statusNote.set(`TSV importado (${parsed.headers.length} columnas, ${parsed.rows.length} filas).`);
    } catch {
      this.statusNote.set('No se pudo leer el portapapeles. Pega con Ctrl+V dentro de la tabla.');
    }
  }

  onApply(): void {
    const initial = this.initialTable();
    this.applied.emit({
      markdown: this.generatedMarkdown(),
      startLine: initial?.startLine,
      endLine: initial?.endLine,
    });
  }
}
