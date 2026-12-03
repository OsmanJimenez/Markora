# Arquetipo 13: Integration Test

- **Propósito:** Validar la interacción real entre repositorio, esquema Dexie, `IndexedDB` (`fake-indexeddb`) y política de retención.
- **Cuándo utilizarlo:** Al modificar `DatabaseService`, `DocumentRepository`, migraciones o reglas de expiración.
- **Estructura:** `src/app/core/persistence/persistence.spec.ts` (con `src/test-setup.ts` cargando `fake-indexeddb/auto`).
- **Convenciones de nombres:** Base de datos aislada por prueba (`markora-test-<timestamp>-<rand>`) y limpieza en `afterEach`.
- **Responsabilidades:** Verificar CRUD, `expiresAt` inmutable, exclusión inmediata y borrado físico de vencidos, y conservación tras reapertura.
- **Dependencias permitidas:** `vitest`, `fake-indexeddb`, `MarkoraDexieDatabase`, `DexieDocumentRepository`.
- **Restricciones:** Nunca compartir la misma base de datos entre pruebas paralelas ni depender de estado previo.
- **Ejemplo funcional:** `src/app/core/persistence/persistence.spec.ts`.
- **Estrategia de pruebas:** Ejecutadas junto con unitarias en `npm run test`.
- **Criterios de aceptación:** Cada caso crea y destruye su propia instancia IndexedDB sin fugas.
- **Antipatrones:** Mockear Dexie por completo ocultando errores reales de índices o transacciones.
