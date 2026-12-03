# Arquetipo 17: GitHub Pages Deployment

- **Propósito:** Automatizar validación, build reproducible y publicación estática gratuita en GitHub Pages.
- **Cuándo utilizarlo:** Cada `push` a `main` o `pull_request` hacia `main`.
- **Estructura:** `.github/workflows/deploy-pages.yml`.
- **Convenciones de nombres:** Jobs `validate-and-build` y `deploy` con permisos mínimos (`contents: read`, `pages: write`, `id-token: write`).
- **Responsabilidades:** Ejecutar `npm ci`, `npm run typecheck`, `npm run test`, `ng build --configuration=production --base-href=...`, verificar artefactos (`index.html`, `ngsw-worker.js`, `ngsw.json`, `manifest.webmanifest`) y crear `.nojekyll`.
- **Dependencias permitidas:** Acciones oficiales de GitHub (`actions/checkout`, `setup-node`, `upload-pages-artifact`, `deploy-pages`).
- **Restricciones:** Cero secretos de backend; no modificar DNS ni configuraciones de otros proyectos; soportar subruta `/Markora/` y dominio dedicado (`CUSTOM_DOMAIN=true`).
- **Ejemplo funcional:** `.github/workflows/deploy-pages.yml`.
- **Estrategia de pruebas:** Ejecución local de `npm run build:pages` y validación de salida en `dist/markora/browser`.
- **Criterios de aceptación:** Artefacto estático autocontenido, sin dependencias de redirección 404 del servidor gracias a `withHashLocation()`.
- **Antipatrones:** Usar `npm install` en CI en lugar de `npm ci` o desplegar sin pasar pruebas.
