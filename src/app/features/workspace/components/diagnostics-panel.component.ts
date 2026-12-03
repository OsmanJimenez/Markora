import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { MarkdownDiagnosticItem } from '../../../core/models/markdown-document.model';

@Component({
  selector: 'mk-diagnostics-panel',
  standalone: true,
  imports: [AtralumeButton, AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <section class="mk-diag-panel" aria-label="Diagnósticos Markdown">
        <header class="mk-diag-head">
          <div class="mk-diag-title-group">
            <strong>Diagnósticos Markdown</strong>
            <span class="mk-diag-count">{{ diagnostics().length }} hallazgo(s)</span>
          </div>
          <div class="mk-diag-controls">
            <label class="mk-diag-toggle">
              <input
                type="checkbox"
                [checked]="styleRulesEnabled()"
                (change)="styleRulesChange.emit($any($event.target).checked)"
              />
              <span>Incluir recomendaciones de estilo</span>
            </label>
            <button atrIconButton size="small" type="button" aria-label="Cerrar panel de diagnósticos" (click)="closed.emit()">
              <atr-icon name="mk-close" />
            </button>
          </div>
        </header>

        <div class="mk-diag-list" role="list">
          @if (diagnostics().length === 0) {
            <p class="mk-diag-empty">Sin problemas detectados en el documento actual.</p>
          } @else {
            @for (item of diagnostics(); track item.id) {
              <div class="mk-diag-item" role="listitem">
                <span class="mk-diag-badge" [attr.data-severity]="item.severity">
                  {{ severityLabel(item.severity) }}
                </span>
                <button
                  type="button"
                  class="mk-diag-main"
                  (click)="navigateRequested.emit(item)"
                >
                  <span class="mk-diag-rule">{{ item.ruleId }}</span>
                  <span class="mk-diag-msg">{{ item.message }}</span>
                  <span class="mk-diag-loc">Línea {{ item.line }}</span>
                </button>
                @if (item.applyFix && item.fixLabel) {
                  <button
                    atrButton
                    appearance="outlined"
                    size="small"
                    type="button"
                    (click)="quickFixRequested.emit(item)"
                  >
                    {{ item.fixLabel }}
                  </button>
                }
              </div>
            }
          }
        </div>
      </section>
    }
  `,
  styles: `
    .mk-diag-panel {
      height: 210px;
      flex: 0 0 210px;
      display: flex;
      flex-direction: column;
      border-top: 1px solid var(--mk-border-strong);
      background: var(--mk-bg-elevated);
    }

    .mk-diag-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 0.4rem 0.85rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-subtle);
      font-size: 0.8rem;
    }

    .mk-diag-title-group,
    .mk-diag-controls {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }

    .mk-diag-count {
      font-size: 0.73rem;
      color: var(--mk-text-subtle);
    }

    .mk-diag-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.76rem;
      color: var(--mk-text-muted);
      cursor: pointer;

      input {
        accent-color: var(--mk-accent);
      }
    }

    .mk-diag-list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 0.35rem 0.65rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .mk-diag-empty {
      margin: 0;
      padding: 1.25rem;
      text-align: center;
      font-size: 0.84rem;
      color: var(--mk-text-muted);
    }

    .mk-diag-item {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.32rem 0.45rem;
      border-radius: var(--mk-radius-sm);

      &:hover {
        background: var(--mk-bg-hover);
      }
    }

    .mk-diag-badge {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      flex-shrink: 0;

      &[data-severity='error'] {
        background: color-mix(in srgb, var(--mk-danger) 16%, transparent);
        color: var(--mk-danger);
      }

      &[data-severity='warning'] {
        background: color-mix(in srgb, var(--mk-warning) 18%, transparent);
        color: var(--mk-warning);
      }

      &[data-severity='info'] {
        background: var(--mk-accent-soft);
        color: var(--mk-accent);
      }
    }

    .mk-diag-main {
      appearance: none;
      border: 0;
      background: transparent;
      flex: 1 1 auto;
      min-width: 0;
      text-align: left;
      display: flex;
      align-items: baseline;
      gap: 0.5rem;
      cursor: pointer;
      color: var(--mk-text);
      font-family: var(--mk-font-sans);
      font-size: 0.82rem;
    }

    .mk-diag-rule {
      font-family: var(--mk-font-mono);
      font-size: 0.74rem;
      color: var(--mk-text-subtle);
      flex-shrink: 0;
    }

    .mk-diag-msg {
      flex: 1 1 auto;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .mk-diag-loc {
      font-family: var(--mk-font-mono);
      font-size: 0.73rem;
      color: var(--mk-text-subtle);
      flex-shrink: 0;
    }
  `,
})
export class DiagnosticsPanelComponent {
  readonly open = input<boolean>(false);
  readonly diagnostics = input<readonly MarkdownDiagnosticItem[]>([]);
  readonly styleRulesEnabled = input<boolean>(true);

  readonly navigateRequested = output<MarkdownDiagnosticItem>();
  readonly quickFixRequested = output<MarkdownDiagnosticItem>();
  readonly styleRulesChange = output<boolean>();
  readonly closed = output<void>();

  severityLabel(severity: MarkdownDiagnosticItem['severity']): string {
    if (severity === 'error') {
      return 'Error';
    }
    if (severity === 'warning') {
      return 'Aviso';
    }
    return 'Estilo';
  }
}
