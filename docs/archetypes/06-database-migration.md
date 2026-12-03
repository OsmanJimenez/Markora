# Arquetipo 06: Database Migration

- **Propósito:** Evolucionar el esquema de IndexedDB mediante versiones incrementales de Dexie sin destruir documentos vigentes.
- **Cuándo utilizarlo:** Al agregar índices o transformar propiedades del modelo `MarkdownDocument`.
- **Estructura:** Declaraciones `this.version(N).stores(...).upgrade(tx => ...)` en `src/app/core/persistence/database.service.ts`.
- **Convenciones de nombres:** Constante `MARKORA_DB_VERSION` incrementada monotónicamente; nunca sobrescribir versiones previas ya publicadas.
- **Responsabilidades:** Mantener compatibilidad hacia atrás con datos ya guardados en el navegador del usuario y preservar `createdAt` y `expiresAt`.
- **Dependencias permitidas:** `dexie`, `core/models/*`.
- **Restricciones:** Nunca eliminar ni vaciar la tabla `documents` durante una migración.
- **Ejemplo funcional:** `src/app/core/persistence/database.service.ts` (`this.version(1).stores({ documents: 'id, updatedAt, expiresAt, createdAt, title' })`).
- **Estrategia de pruebas:** Pruebas de integración en `persistence.spec.ts` abriendo la base con datos previos y verificando conservación tras reapertura/upgrade.
- **Criterios de aceptación:** Los documentos vigentes sobreviven intactos tras la migración; `expiresAt` permanece inmutable.
- **Antipatrones:** Modificar el esquema de `version(1)` en sitio después de producción o borrar la DB para "arreglar" cambios de esquema.
