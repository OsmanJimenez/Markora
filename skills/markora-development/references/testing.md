# Testing Strategy — Markora

- **Unitarias (Vitest + jsdom):**
  - `src/app/core/retention/retention.spec.ts` — Cálculo de 30 días, advertencia de 3 días, filtrado de vencidos.
  - `src/app/core/markdown/markdown.spec.ts` — Renderizado GFM, alertas, XSS/imágenes externas, checklists, TOC, búsqueda local.
  - `src/app/core/io/file-io.spec.ts` — Extensiones, límite de 2 MB, BOM UTF-8, archivos binarios, nombres seguros.
- **Integración (Vitest + fake-indexeddb):**
  - `src/app/core/persistence/persistence.spec.ts` — CRUD Dexie, `expiresAt` inmutable, exclusión inmediata y purga física de vencidos, reapertura de base de datos.
- **E2E (Playwright):**
  - `e2e/markora.spec.ts` — Importación, split view, checklist interactivo, búsqueda global, diff y restauración, descarga `.md`, recarga persistente, expiración, responsive móvil y cero peticiones externas.
- **Regla de datos:** Todas las pruebas usan exclusivamente datos sintéticos.
