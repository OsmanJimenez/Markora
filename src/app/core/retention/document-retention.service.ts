import { DestroyRef, Injectable, inject } from '@angular/core';
import { IndexedDbDocumentRepository } from '../persistence/document.repository';

export const RETENTION_SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes while active

@Injectable({ providedIn: 'root' })
export class DocumentRetentionService {
  private readonly repository = inject(IndexedDbDocumentRepository);
  private readonly destroyRef = inject(DestroyRef);
  private started = false;
  private onPurgedCallback: ((purgedIds: string[]) => void) | null = null;

  /**
   * Immediately purges all expired documents and their original copies from IndexedDB.
   */
  async purgeExpired(now: number = Date.now()): Promise<string[]> {
    const purgedIds = await this.repository.purgeExpired(now);
    if (purgedIds.length > 0 && this.onPurgedCallback) {
      this.onPurgedCallback(purgedIds);
    }
    return purgedIds;
  }

  /**
   * Registers lifecycle hooks to clean up expired documents:
   * - on focus recovery
   * - on visibility change (returning from suspended/background tab)
   * - periodically while the application is active
   *
   * Note: Browsers do not guarantee scheduled execution when the app is completely closed.
   */
  startLifecycleWatch(onPurged?: (purgedIds: string[]) => void): void {
    if (onPurged) {
      this.onPurgedCallback = onPurged;
    }
    if (this.started || typeof window === 'undefined') {
      return;
    }
    this.started = true;

    const triggerSweep = () => {
      void this.purgeExpired();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSweep();
      }
    };

    window.addEventListener('focus', triggerSweep);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(triggerSweep, RETENTION_SWEEP_INTERVAL_MS);

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('focus', triggerSweep);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
      this.started = false;
    });
  }
}
