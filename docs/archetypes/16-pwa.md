# Arquetipo 16: PWA

- **Propósito:** Garantizar instalabilidad y operación 100% offline tras la primera carga completa, con actualizaciones controladas.
- **Cuándo utilizarlo:** Cambios en recursos estáticos, manifest, iconos, caché del app shell o ciclo de actualización.
- **Estructura:** `ngsw-config.json`, `public/manifest.webmanifest`, `public/favicon.svg`, `src/app/core/state/pwa-update.service.ts`.
- **Convenciones de nombres:** Registro en `app.config.ts` mediante `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() })`.
- **Responsabilidades:** Precachear app shell y activos locales, detectar `VERSION_READY` y `unrecoverable`, y preservar IndexedDB en actualizaciones.
- **Dependencias permitidas:** `@angular/service-worker`.
- **Restricciones:** Nunca usar el Service Worker o Cache Storage para guardar documentos del usuario; nunca referenciar fuentes o iconos externos.
- **Ejemplo funcional:** `ngsw-config.json` y `src/app/core/state/pwa-update.service.ts`.
- **Estrategia de pruebas:** Build de producción (`npm run build`) verificando generación de `ngsw-worker.js` y `ngsw.json`, más recarga offline.
- **Criterios de aceptación:** Manifest válido con `start_url: "./"` y `scope: "./"`, compatible con subruta `/Markora/` y dominio raíz.
- **Antipatrones:** Hardcodear rutas absolutas `/assets/...` que rompen al desplegar bajo subruta de GitHub Pages.
