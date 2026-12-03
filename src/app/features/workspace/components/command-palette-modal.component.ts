import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import {
  CommandRegistryService,
  MarkoraCommand,
} from '../../../core/commands/command-registry.service';

@Component({
  selector: 'mk-command-palette-modal',
  standalone: true,
  imports: [AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="mk-cp-backdrop"
        role="presentation"
        (click)="closed.emit()"
        (keydown.escape)="closed.emit()"
      >
        <div
          class="mk-cp-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Paleta de comandos"
          (click)="$event.stopPropagation()"
          (keydown)="onKeyDown($event)"
        >
          <div class="mk-cp-input-row">
            <span class="mk-cp-prompt" aria-hidden="true">&gt;</span>
            <input
              type="search"
              class="mk-cp-input"
              placeholder="Escribe un comando (ej. formatear, tabla, concentración, tema)…"
              aria-label="Buscar comando"
              [value]="query()"
              (input)="onQueryInput($any($event.target).value)"
              autofocus
            />
            <button atrIconButton size="small" type="button" aria-label="Cerrar paleta" (click)="closed.emit()">
              <atr-icon name="mk-close" />
            </button>
          </div>

          <div class="mk-cp-list" role="listbox" aria-label="Comandos disponibles">
            @if (filtered().length === 0) {
              <p class="mk-cp-empty">No se encontraron comandos para «{{ query() }}».</p>
            } @else {
              @for (cmd of filtered(); track cmd.id; let idx = $index) {
                <button
                  type="button"
                  role="option"
                  class="mk-cp-item"
                  [class.is-selected]="idx === selectedIndex()"
                  [disabled]="!isAvailable(cmd)"
                  [attr.aria-selected]="idx === selectedIndex()"
                  (mouseenter)="selectedIndex.set(idx)"
                  (click)="runCommand(cmd)"
                >
                  <div class="mk-cp-item-main">
                    <span class="mk-cp-cat">{{ cmd.category }}</span>
                    <span class="mk-cp-name">{{ cmd.name }}</span>
                    <span class="mk-cp-desc">{{ cmd.description }}</span>
                  </div>
                  @if (cmd.shortcut) {
                    <kbd class="mk-cp-kbd">{{ cmd.shortcut }}</kbd>
                  }
                </button>
              }
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .mk-cp-backdrop {
      position: fixed;
      inset: 0;
      z-index: 970;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 8vh 1rem 1rem;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(2px);
    }

    .mk-cp-dialog {
      width: min(640px, 100%);
      max-height: 70vh;
      display: flex;
      flex-direction: column;
      background: var(--mk-bg-elevated);
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-lg);
      box-shadow: var(--mk-shadow-md);
      overflow: hidden;
    }

    .mk-cp-input-row {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.7rem 0.9rem;
      border-bottom: 1px solid var(--mk-border);
    }

    .mk-cp-prompt {
      font-family: var(--mk-font-mono);
      font-weight: 700;
      color: var(--mk-accent);
    }

    .mk-cp-input {
      flex: 1 1 auto;
      border: 0;
      background: transparent;
      color: var(--mk-text);
      font-family: var(--mk-font-sans);
      font-size: 0.94rem;
      outline: none;
    }

    .mk-cp-list {
      overflow-y: auto;
      padding: 0.4rem;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .mk-cp-empty {
      margin: 0;
      padding: 1.5rem 1rem;
      text-align: center;
      font-size: 0.85rem;
      color: var(--mk-text-muted);
    }

    .mk-cp-item {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      text-align: left;
      padding: 0.5rem 0.7rem;
      border-radius: var(--mk-radius-sm);
      cursor: pointer;
      color: var(--mk-text);

      &.is-selected:not([disabled]),
      &:hover:not([disabled]) {
        background: var(--mk-accent-soft);
        border-color: color-mix(in srgb, var(--mk-accent) 30%, transparent);
      }

      &:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
    }

    .mk-cp-item-main {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.45rem;
      min-width: 0;
    }

    .mk-cp-cat {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--mk-accent);
    }

    .mk-cp-name {
      font-size: 0.86rem;
      font-weight: 600;
    }

    .mk-cp-desc {
      font-size: 0.76rem;
      color: var(--mk-text-subtle);
    }

    .mk-cp-kbd {
      flex-shrink: 0;
      font-family: var(--mk-font-mono);
      font-size: 0.71rem;
      padding: 0.12rem 0.4rem;
      border-radius: 4px;
      border: 1px solid var(--mk-border-strong);
      background: var(--mk-bg-subtle);
      color: var(--mk-text-muted);
    }
  `,
})
export class CommandPaletteModalComponent {
  private readonly registry = inject(CommandRegistryService);

  readonly open = input<boolean>(false);
  readonly closed = output<void>();

  readonly query = signal('');
  readonly selectedIndex = signal(0);

  readonly filtered = computed(() => this.registry.search(this.query()));

  constructor() {
    effect(() => {
      if (this.open()) {
        this.query.set('');
        this.selectedIndex.set(0);
      }
    });
  }

  onQueryInput(value: string): void {
    this.query.set(value);
    this.selectedIndex.set(0);
  }

  isAvailable(cmd: MarkoraCommand): boolean {
    return cmd.when ? cmd.when() : true;
  }

  onKeyDown(event: KeyboardEvent): void {
    const items = this.filtered();
    if (items.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.selectedIndex.update((i) => (i + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.selectedIndex.update((i) => (i - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const cmd = items[this.selectedIndex()];
      if (cmd && this.isAvailable(cmd)) {
        void this.runCommand(cmd);
      }
    }
  }

  async runCommand(cmd: MarkoraCommand): Promise<void> {
    if (!this.isAvailable(cmd)) {
      return;
    }
    this.closed.emit();
    await this.registry.execute(cmd.id);
  }
}
