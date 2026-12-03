# Architecture — Markora

## Capas principales

- `src/app/core/models/`: Contratos inmutables de dominio (`MarkdownDocument`, `WorkspaceSettings`, `DocumentTemplate`, `DocumentHeading`, `SearchMatch`).
- `src/app/core/persistence/`: `DatabaseService` (esquema Dexie versionado) y `DocumentRepository` / `IndexedDbDocumentRepository`.
- `src/app/core/retention/`: `retention-policy.ts` (reglas puras de 30 días) y `DocumentRetentionService` (purga al inicio, foco, visibilidad y barrido periódico).
- `src/app/core/markdown/`: `MarkdownRenderService` (`markdown-it` + `highlight.js` + task lists + GitHub Alerts + mapeo de líneas), `html-sanitizer.ts` (DOMPurify estricto), `checklist-transformer.ts`, `search.engine.ts`.
- `src/app/core/io/`: `FileImportService` (validación de extensión, 2 MB, UTF-8/BOM, binarios, portapapeles) y `FileExportService` (descarga `.md`, copia Markdown/HTML, impresión).
- `src/app/core/state/`: `WorkspaceStore` (Angular Signals + autoguardado con debounce + `BroadcastChannel`), `ThemeService`, `PwaUpdateService`.
- `src/app/shared/components/`: `SplitPaneComponent` (accesible) y `ConfirmDialogComponent`.
- `src/app/features/workspace/`: `WorkspaceShellComponent` y subcomponentes (`NotebookSidebarComponent`, `MarkdownEditorComponent`, `MarkdownPreviewComponent`, `DiffViewerComponent`, `TocPanelComponent`, `GlobalSearchModalComponent`, `SettingsModalComponent`).
- `src/app/features/playground/`: `PlaygroundComponent` (solo desarrollo, datos sintéticos, sin IndexedDB).

## Flujo de datos

1. `WorkspaceStore.initialize()` ejecuta `DocumentRetentionService.purgeExpired()` antes de consultar IndexedDB.
2. El Markdown activo es siempre la única fuente de verdad.
3. Ediciones en `MarkdownEditorComponent` o clicks en checkboxes de `MarkdownPreviewComponent` actualizan `WorkspaceStore`, disparan autoguardado con debounce (400 ms) y solo marcan `saveStatus = 'saved'` tras confirmación de IndexedDB.
4. `rendered` es un `computed()` puro sobre el Markdown activo.
