# Pegado Inteligente y Portapapeles — Markora

- **`ClipboardSmartService` (`src/app/core/io/clipboard-smart.service.ts`):**
  - Sanitiza primero todo HTML pegado con DOMPurify (bloqueando `script`, `iframe`, `form`, `style`, `img`, `src`) antes de convertirlo con `TurndownService` + reglas GFM (tablas, tachado, checklists, bloques de código).
  - Detecta datos TSV tabulares (`isTsvTabularText`) de forma conservadora y los convierte a tabla GFM (`parseTsvToTable`).
  - Al pegar una URL segura sobre texto seleccionado en CodeMirror, lo envuelve automáticamente como `[selección](url)`.
  - Nunca sobrescribe silenciosamente pegados ambiguos: ofrece un banner contextual 1-clic para convertir HTML o TSV.

- El pegado binario usa archivos raster reales del ClipboardEvent, no URLs extraídas de HTML. Valida formato, cabecera, tamaño, dimensiones y decodificación nativa; conserva los bytes originales en el Markdown. Rechaza las operaciones que superan 2 MiB y no reemplaza contenido si el documento o la selección cambian durante la lectura.
- Detecta código Mermaid multilinea copiado sin fence únicamente en una línea vacía fuera de un bloque de código; inserta un fence Mermaid editable mediante una transacción reversible.
