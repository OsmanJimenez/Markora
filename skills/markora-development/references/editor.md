# Editor, Preview, Scroll Sync & Diff — Markora

- **Editor (`MarkdownEditorComponent`):** CodeMirror 6 con `@codemirror/lang-markdown`, `@codemirror/language-data`, `@codemirror/search`, `@codemirror/commands`, `foldGutter`, `lineNumbers` y `Compartment` dinámicos para tema claro/oscuro, tamaño de fuente y ajuste de línea.
- **Previsualización (`MarkdownPreviewComponent`):** Renderiza únicamente HTML sanitizado por `MarkdownRenderService` + `sanitizeMarkdownHtml`. Delega clicks en botones `[data-copy-code]` y cambios en checkboxes `[data-task-line]`.
- **Checklists (`checklist-transformer.ts`):** `toggleTaskAtLine(markdown, lineNumber1Based, nextChecked)` modifica únicamente `[ ]` / `[x]` en la línea exacta e ignora bloques de código cercados.
- **Scroll Sync:** Mapeo por atributo `data-source-line` en bloques renderizados con interpolación entre bloques vecinos y bloqueo temporal (`120ms`) para evitar ciclos de eventos.
- **Comparación (`DiffViewerComponent`):** `@codemirror/merge` (`MergeView`) con copia original de solo lectura a la izquierda y documento actual editable a la derecha, más restauración explícita tras confirmación.
