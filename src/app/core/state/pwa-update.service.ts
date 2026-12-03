import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Injectable({ providedIn: 'root' })
export class PwaUpdateService {
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  readonly updateAvailable = signal(false);
  readonly updateError = signal<string | null>(null);
  readonly isOffline = signal(typeof navigator !== 'undefined' ? !navigator.onLine : false);

  initialize(): void {
    if (typeof window !== 'undefined') {
      const syncOnline = () => this.isOffline.set(!navigator.onLine);
      window.addEventListener('online', syncOnline);
      window.addEventListener('offline', syncOnline);
      this.destroyRef.onDestroy(() => {
        window.removeEventListener('online', syncOnline);
        window.removeEventListener('offline', syncOnline);
      });
    }

    if (!this.swUpdate || !this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: VersionEvent) => {
        if (event.type === 'VERSION_READY') {
          this.updateAvailable.set(true);
          this.updateError.set(null);
        } else if (event.type === 'VERSION_INSTALLATION_FAILED') {
          this.updateError.set(
            'No se pudo instalar la nueva versión. Tus documentos locales siguen intactos.',
          );
        }
      });

    this.swUpdate.unrecoverable
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.updateError.set(
          'Se detectó un estado inconsistente en caché. Recarga la aplicación para recuperarla (tus documentos locales se conservan).',
        );
      });
  }

  async applyUpdate(): Promise<void> {
    if (!this.swUpdate || !this.swUpdate.isEnabled) {
      window.location.reload();
      return;
    }
    try {
      await this.swUpdate.activateUpdate();
      window.location.reload();
    } catch {
      this.updateError.set(
        'Error al activar la actualización. Recarga manualmente; tus documentos en IndexedDB no se ven afectados.',
      );
    }
  }

  dismissUpdate(): void {
    this.updateAvailable.set(false);
  }
}
