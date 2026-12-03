import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'mk-split-pane',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #container class="mk-split" [class.mk-split--dragging]="dragging()">
      <div class="mk-split__pane mk-split__pane--left" [style.flex-basis.%]="ratio()">
        <ng-content select="[mkSplitLeft]" />
      </div>

      <div
        class="mk-split__divider"
        role="separator"
        tabindex="0"
        aria-orientation="vertical"
        aria-label="Redimensionar paneles de editor y previsualización"
        [attr.aria-valuenow]="Math.round(ratio())"
        [attr.aria-valuemin]="minRatio()"
        [attr.aria-valuemax]="maxRatio()"
        title="Arrastra para redimensionar o haz doble clic para restablecer (50/50)"
        (pointerdown)="onPointerDown($event)"
        (dblclick)="resetRatio()"
        (keydown)="onKeyDown($event)"
      >
        <span class="mk-split__grip" aria-hidden="true"></span>
      </div>

      <div class="mk-split__pane mk-split__pane--right" [style.flex-basis.%]="100 - ratio()">
        <ng-content select="[mkSplitRight]" />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
      height: 100%;
    }

    .mk-split {
      display: flex;
      flex: 1 1 auto;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .mk-split--dragging {
      user-select: none;
      cursor: col-resize;
    }

    .mk-split__pane {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      flex-grow: 0;
      flex-shrink: 0;
    }

    .mk-split__divider {
      flex: 0 0 9px;
      position: relative;
      cursor: col-resize;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--mk-bg-subtle);
      border-left: 1px solid var(--mk-border);
      border-right: 1px solid var(--mk-border);
      touch-action: none;
      transition: background 120ms ease;

      &:hover,
      &:focus-visible {
        background: var(--mk-accent-soft);
      }

      &:focus-visible {
        outline: 2px solid var(--mk-accent);
        outline-offset: -2px;
      }
    }

    .mk-split__grip {
      width: 3px;
      height: 32px;
      border-radius: 999px;
      background: var(--mk-border-strong);
      transition: background 120ms ease;
    }

    .mk-split__divider:hover .mk-split__grip,
    .mk-split--dragging .mk-split__grip {
      background: var(--mk-accent);
    }
  `,
})
export class SplitPaneComponent {
  protected readonly Math = Math;
  readonly ratio = model<number>(50);
  readonly minRatio = input<number>(25);
  readonly maxRatio = input<number>(75);
  readonly dragging = signal(false);

  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');

  onPointerDown(event: PointerEvent): void {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    this.dragging.set(true);

    const onMove = (moveEvent: PointerEvent) => {
      const rect = this.container().nativeElement.getBoundingClientRect();
      if (rect.width <= 0) {
        return;
      }
      const nextRatio = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      this.ratio.set(this.clamp(nextRatio));
    };

    const onUp = () => {
      this.dragging.set(false);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  }

  onKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 10 : 2;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.ratio.set(this.clamp(this.ratio() - step));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.ratio.set(this.clamp(this.ratio() + step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.ratio.set(this.minRatio());
    } else if (event.key === 'End') {
      event.preventDefault();
      this.ratio.set(this.maxRatio());
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.resetRatio();
    }
  }

  resetRatio(): void {
    this.ratio.set(50);
  }

  private clamp(value: number): number {
    return Math.min(this.maxRatio(), Math.max(this.minRatio(), value));
  }
}
