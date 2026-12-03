# Arquetipo 09: File Import/Export Handler

- **Propósito:** Gestionar la entrada y salida local de archivos Markdown con validaciones estrictas de formato, tamaño y codificación.
- **Cuándo utilizarlo:** Importación de archivos, drag & drop, pegado desde portapapeles, descarga `.md`, copia enriquecida o impresión.
- **Estructura:** `src/app/core/io/file-import.service.ts` y `src/app/core/io/file-export.service.ts`.
- **Convenciones de nombres:** `FileImportService`, `FileExportService` y funciones puras exportadas (`isSupportedExtension`, `validateTextPayload`, `buildSafeFileName`).
- **Responsabilidades:** Validar extensiones (`.md`, `.markdown`, `.txt`), límite de 2 MB, ausencia de bytes NUL binarios, strip de BOM UTF-8, sanitización de nombres de descarga y liberación de `Blob` URLs.
- **Dependencias permitidas:** APIs Web (`File`, `TextDecoder`, `Blob`, `URL.createObjectURL`, `ClipboardItem`), `html-sanitizer.ts`.
- **Restricciones:** Nunca sobrescribir automáticamente archivos locales; nunca enviar archivos a la red; revocar siempre object URLs.
- **Ejemplo funcional:** `FileImportService.importFiles()` y `FileExportService.downloadMarkdown()`.
- **Estrategia de pruebas:** Pruebas unitarias en `src/app/core/io/file-io.spec.ts` + E2E de importación y descarga en `e2e/markora.spec.ts`.
- **Criterios de aceptación:** Mensajes claros ante archivos inválidos o > 2 MB; preservación de `originalContent` al importar.
- **Antipatrones:** Leer archivos sin validar tamaño/tipo o omitir `URL.revokeObjectURL`.
