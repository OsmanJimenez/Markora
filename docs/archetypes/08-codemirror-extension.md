# Arquetipo 08: CodeMirror Extension

- **Propósito:** Configurar capacidades del editor Markdown o vista de comparación usando extensiones y compartimentos de CodeMirror 6.
- **Cuándo utilizarlo:** Para agregar atajos, resaltado, plegado, búsqueda/reemplazo o reconfiguración dinámica (tema, fuente, ajuste de línea).
- **Estructura:** `src/app/features/workspace/components/markdown-editor.component.ts` y `diff-viewer.component.ts`.
- **Convenciones de nombres:** Compartimentos `<feature>Compartment = new Compartment()`, temas `buildEditorTheme(...)`.
- **Responsabilidades:** Configurar `EditorState`, reaccionar a `effect()` sin recrear innecesariamente la vista y emitir cambios al padre sin crear bucles.
- **Dependencias permitidas:** `@codemirror/*`, `@lezer/highlight`.
- **Restricciones:** Destruir siempre `EditorView` / `MergeView` en `DestroyRef.onDestroy`; evitar recrear el estado en cada pulsación de tecla.
- **Ejemplo funcional:** `MarkdownEditorComponent` (`themeCompartment`, `wrapCompartment`, `gutterCompartment`).
- **Estrategia de pruebas:** Validación en Playground + pruebas E2E de edición, diff y restauración.
- **Criterios de aceptación:** Undo/redo intacto por documento, sin pérdida de cursor al guardar, sin fugas de memoria al destruir.
- **Antipatrones:** Mutar el DOM interno de `.cm-content` manualmente o disparar `contentChange` durante actualizaciones externas.
