# Source Mapping, Navegación Bidireccional y Transformaciones — Markora

- **Source Mapping:** `MarkdownRenderService` inyecta `data-source-line`, `data-source-line-end` y `data-block-type` en bloques raíz y construye `blocks: SourceBlockRange[]` y `headings: DocumentHeading[]` (con `endLine` de sección).
- **Navegación bidireccional:** Doble clic en cualquier bloque de `MarkdownPreviewComponent` salta a su línea en CodeMirror 6; clic simple abre la barra contextual (Ir al editor, Seleccionar, Editar tabla, Copiar MD, Mover ↑/↓, Duplicar, Eliminar).
- **Integridad:** Todas las transformaciones (`document-transforms.ts`, `table-model.ts`) modifican únicamente el rango afectado y se despachan con `applyUndoableDocumentChange()` para preservar `Ctrl+Z` / `Ctrl+Y`.
