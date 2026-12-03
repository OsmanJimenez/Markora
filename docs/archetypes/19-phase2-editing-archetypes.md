# Arquetipos Consolidados — Fase 2 (Edición Avanzada)

Estos arquetipos consolidan los patrones reales introducidos en Fase 2 sin crear abstracciones vacías. Todos corresponden a implementaciones activas del repositorio.

## 19. Editor Command, Command Registry & Command Palette
- **Propósito:** Centralizar acciones del workspace en un único registro reutilizado por la paleta (`Ctrl+Shift+P`/`F1`), barra superior y atajos.
- **Cuándo usarlo / no usarlo:** Usarlo para cualquier acción invocable por el usuario; no usarlo para eventos internos de bajo nivel.
- **Implementación real:** `src/app/core/commands/command-registry.service.ts` + `src/app/features/workspace/components/command-palette-modal.component.ts`.
- **Seguridad y rendimiento:** Evalúa `when()` en tiempo O(1); filtrado en memoria sin dependencias externas.
- **Pruebas:** `phase2-engines.spec.ts` + E2E en `e2e/markora.spec.ts`.

## 20. Markdown Source Mapping, Contextual Action & Document Transformation
- **Propósito:** Coordinar bloques renderizados con sus rangos de líneas (`data-source-line`, `data-source-line-end`, `data-block-type`) y aplicar ediciones reversibles sobre el Markdown fuente.
- **Implementación real:** `src/app/core/markdown/document-transforms.ts` + `MarkdownPreviewComponent` + `MarkdownEditorComponent.applyUndoableDocumentChange()`.
- **Restricciones:** Nunca usar HTML renderizado como fuente de persistencia; toda transformación debe poder deshacerse con `Ctrl+Z`.
- **Pruebas:** `phase2-engines.spec.ts` + E2E.

## 21. Visual Table Editing (`table-model.ts` + `TableEditorModalComponent`)
- **Propósito:** Permitir edición visual de tablas GFM (filas, columnas, alineación, TSV) reemplazando únicamente el rango exacto de líneas de la tabla.
- **Implementación real:** `src/app/core/markdown/table-model.ts` + `src/app/features/workspace/components/table-editor-modal.component.ts`.
- **Casos cubiertos:** Pipes escapados `\|`, código inline `` `a|b` ``, filas irregulares, Unicode, alineaciones `:---`/`:---:`/`---:`, pegado TSV.

## 22. Smart Clipboard Handler (`ClipboardSmartService`)
- **Propósito:** Convertir HTML enriquecido o TSV del portapapeles a Markdown GFM limpio 100% en local.
- **Seguridad:** Sanitización DOMPurify obligatoria ANTES de `TurndownService`; bloqueo de scripts, iframes, formularios e imágenes externas.
- **Implementación real:** `src/app/core/io/clipboard-smart.service.ts`.

## 23. Markdown Diagnostics, Quick Fixes & Lazy Formatter
- **Propósito:** Proveer inteligencia Markdown local (`@codemirror/lint` + `DiagnosticsPanelComponent`) y formateo explícito diferido (`MarkdownFormatterService` con Prettier Standalone).
- **Implementación real:** `src/app/core/markdown/diagnostics.engine.ts` + `src/app/core/markdown/formatter.service.ts`.
- **Rendimiento:** Motor de diagnósticos en < 2 ms; Prettier cargado dinámicamente (0 bytes en bundle inicial).

## 24. Lazy Diagram Renderer (`MermaidRendererService`)
- **Propósito:** Renderizar diagramas Mermaid 100% offline con carga diferida, `securityLevel: 'strict'`, sanitización SVG DOMPurify y caché por hash.
- **Implementación real:** `src/app/core/markdown/mermaid-renderer.service.ts` + hidratación en `MarkdownPreviewComponent`.
- **Restricciones:** Sin `htmlLabels`, sin directivas `%%{init}%%` arbitrarias, límite de 20 000 caracteres y recuperación legible ante errores de sintaxis.

## 25. Structural Document Outline & Workspace Modes
- **Propósito:** Navegar, filtrar, plegar, copiar, reordenar y cambiar niveles de secciones H1–H6, y alternar modo concentración (`focusMode`) sin duplicar layouts.
- **Implementación real:** `src/app/features/workspace/components/toc-panel.component.ts` + `WorkspaceShellComponent`.
