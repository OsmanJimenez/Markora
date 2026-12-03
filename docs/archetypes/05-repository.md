# Arquetipo 05: Repository

- **Propósito:** Aislar el acceso a IndexedDB detrás de un contrato tipado y fácilmente verificable en pruebas.
- **Cuándo utilizarlo:** Toda operación de lectura, escritura, actualización o purga sobre tablas de Dexie.
- **Estructura:** `src/app/core/persistence/<entity>.repository.ts`.
- **Convenciones de nombres:** Interfaz `<Entity>Repository`, implementación pura `Dexie<Entity>Repository`, adaptador DI `IndexedDb<Entity>Repository`.
- **Responsabilidades:** CRUD tipado, preservación inmutable de `createdAt`/`expiresAt`, filtrado inmediato de vencidos y traducción de `QuotaExceededError` a `StorageQuotaError`.
- **Dependencias permitidas:** `DatabaseService`, `retention-policy.ts`, `core/models/*`.
- **Restricciones:** Prohibido exponer documentos vencidos en cualquier método de consulta.
- **Ejemplo funcional:** `src/app/core/persistence/document.repository.ts`.
- **Estrategia de pruebas:** Pruebas de integración contra `fake-indexeddb` (`src/app/core/persistence/persistence.spec.ts`).
- **Criterios de aceptación:** `update()` nunca extiende `expiresAt`; `purgeExpired()` elimina físicamente documento y `originalContent`.
- **Antipatrones:** Consultas Dexie directas desde componentes o ignorar errores de cuota del navegador.
