# Arquetipo 12: Unit Test

- **Propósito:** Verificar lógica pura de dominio, renderizado, sanitización, búsqueda, checklists, retención e I/O en milisegundos.
- **Cuándo utilizarlo:** Para toda función pura o servicio sin dependencias de red.
- **Estructura:** Archivo `*.spec.ts` colocado junto al módulo probado (ej. `src/app/core/markdown/markdown.spec.ts`).
- **Convenciones de nombres:** `<module>.spec.ts` ejecutado por Vitest (`vitest.config.ts`).
- **Responsabilidades:** Cubrir caminos felices, bordes (líneas duplicadas, bloques de código, BOM UTF-8, archivos > 2 MB) y vectores maliciosos con datos 100% sintéticos.
- **Dependencias permitidas:** `vitest`, módulos locales bajo prueba.
- **Restricciones:** Sin llamadas a red, sin datos corporativos reales, sin dependencia de reloj no determinista.
- **Ejemplo funcional:** `src/app/core/retention/retention.spec.ts`, `src/app/core/markdown/markdown.spec.ts`, `src/app/core/io/file-io.spec.ts`.
- **Estrategia de pruebas:** Ejecutadas en `npm run test` y en el pipeline de CI.
- **Criterios de aceptación:** Deterministas, rápidas (< 3s la suite completa) y con aserciones específicas sobre DOM o estructuras.
- **Antipatrones:** Pruebas acopladas a detalles privados de implementación o que usan datos reales sensibles.
