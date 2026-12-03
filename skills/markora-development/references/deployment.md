# PWA Offline & GitHub Pages Deployment — Markora

- **PWA:** `ngsw-config.json` precachea el app shell y recursos estáticos locales (`favicon.svg`, `manifest.webmanifest`, bundles JS/CSS). Nunca usar el Service Worker como repositorio de documentos.
- **Actualizaciones:** `PwaUpdateService` escucha `SwUpdate.versionUpdates` (`VERSION_READY`, `VERSION_INSTALLATION_FAILED`) y `unrecoverable`, mostrando un banner controlado sin afectar los documentos en IndexedDB.
- **Ruteo estático:** `provideRouter(routes, withHashLocation())` elimina la necesidad de redirecciones del servidor en GitHub Pages.
- **CI/CD (`.github/workflows/deploy-pages.yml`):** Ejecuta `npm ci`, `npm run typecheck`, `npm run test`, `ng build --configuration=production --base-href=...`, valida artefactos (`index.html`, `ngsw-worker.js`, `ngsw.json`, `manifest.webmanifest`) y publica en GitHub Pages.
- **Dominios:** Soporta `/Markora/` por defecto o `/` cuando se configura la variable `CUSTOM_DOMAIN=true` (propuesta: `markora.osmanjimenez.dev`).
