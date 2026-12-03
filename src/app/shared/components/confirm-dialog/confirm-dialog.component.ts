import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';

@Component({
  selector: 'mk-confirm-dialog',
  standalone: true,
  imports: [AtralumeButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="mk-modal-backdrop"
        role="presentation"
        (click)="cancelled.emit()"
        (keydown.escape)="cancelled.emit()"
      >
        <div
          class="mk-modal-card"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-labelledby]="'mk-confirm-title'"
          [attr.aria-describedby]="'mk-confirm-desc'"
          (click)="$event.stopPropagation()"
        >
          <h2 id="mk-confirm-title" class="mk-modal-title">{{ title() }}</h2>
          <p id="mk-confirm-desc" class="mk-modal-body">{{ message() }}</p>
          <div class="mk-modal-actions">
            <button atrButton appearance="outlined" size="small" type="button" (click)="cancelled.emit()">
              {{ cancelLabel() }}
            </button>
            <button
              atrButton
              appearance="filled"
              size="small"
              type="button"
              [class.mk-btn-danger]="destructive()"
              (click)="confirmed.emit()"
            >
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .mk-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: grid;
      place-items: center;
      padding: 1rem;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(2px);
    }

    .mk-modal-card {
      width: min(440px, 100%);
      background: var(--mk-bg-elevated);
      color: var(--mk-text);
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-lg);
      box-shadow: var(--mk-shadow-md);
      padding: 1.25rem 1.35rem;
    }

    .mk-modal-title {
      margin: 0 0 0.5rem;
      font-size: 1.05rem;
      font-weight: 650;
    }

    .mk-modal-body {
      margin: 0 0 1.25rem;
      color: var(--mk-text-muted);
      font-size: 0.9rem;
      line-height: 1.5;
    }

    .mk-modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
    }

    .mk-btn-danger {
      background: var(--mk-danger) !important;
      color: #ffffff !important;
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input<boolean>(false);
  readonly title = input<string>('Confirmar acción');
  readonly message = input<string>('');
  readonly confirmLabel = input<string>('Confirmar');
  readonly cancelLabel = input<string>('Cancelar');
  readonly destructive = input<boolean>(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
