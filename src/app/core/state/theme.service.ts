import { Injectable, computed, signal } from '@angular/core';
import { ThemeMode } from '../models/markdown-document.model';

const THEME_STORAGE_KEY = 'markora:theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly modeSignal = signal<ThemeMode>('system');
  private readonly systemDarkSignal = signal<boolean>(false);

  readonly mode = this.modeSignal.asReadonly();

  readonly resolvedTheme = computed<'light' | 'dark'>(() => {
    const current = this.modeSignal();
    if (current === 'system') {
      return this.systemDarkSignal() ? 'dark' : 'light';
    }
    return current;
  });

  initialize(): void {
    if (typeof window === 'undefined') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.systemDarkSignal.set(mediaQuery.matches);
    mediaQuery.addEventListener('change', (event) => {
      this.systemDarkSignal.set(event.matches);
    });

    const stored = this.readStoredTheme();
    this.setTheme(stored);
  }

  setTheme(mode: ThemeMode): void {
    this.modeSignal.set(mode);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-atr-theme', mode);
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures in private browsing
    }
  }

  cycleTheme(): ThemeMode {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(this.modeSignal()) + 1) % order.length];
    this.setTheme(next);
    return next;
  }

  private readStoredTheme(): ThemeMode {
    try {
      const value = localStorage.getItem(THEME_STORAGE_KEY);
      if (value === 'light' || value === 'dark' || value === 'system') {
        return value;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'system';
  }
}
