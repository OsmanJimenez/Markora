# Diagnósticos Markdown y Formateo — Markora

- **Diagnósticos (`diagnostics.engine.ts`):** Motor local en TypeScript puro conectado a `@codemirror/lint` (`lintGutter` + tooltips con Quick Fix) y a `DiagnosticsPanelComponent` bajo demanda.
- **Reglas:** `MD001` (salto de encabezado), `MD018` (espacio tras `#`), `MD024` (encabezado duplicado), `MD040` (bloque sin lenguaje, estilo), `MD042` (enlace vacío), `MD056` (tabla con columnas inconsistentes), `MK-FENCE` (bloque sin cierre), `MK-SEC01` (protocolo inseguro), `MD009` (espacios finales, estilo).
- **Formateo (`MarkdownFormatterService`):** Carga diferida de `prettier/standalone` + `prettier/plugins/markdown`. Siempre explícito (nunca al guardar) y reversible con `Ctrl+Z`.
