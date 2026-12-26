import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideAtralume } from '@osmanjimenez/atralume';
import {
  ATRALUME_BUILTIN_ICONS,
  provideAtralumeIcons,
} from '@osmanjimenez/atralume/icon';
import { isAndroidApp } from './core/io/native-document.service';
import { routes } from './app.routes';
import { MARKORA_ICONS } from './core/icons/markora-icons';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    provideAtralume(),
    provideAtralumeIcons([...ATRALUME_BUILTIN_ICONS, ...MARKORA_ICONS]),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !isAndroidApp(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
