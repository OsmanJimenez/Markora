# Arquetipo 03: Signals Store

- **Propósito:** Centralizar el estado reactivo de una capacidad usando Angular Signals sin dependencias pesadas (sin NgRx).
- **Cuándo utilizarlo:** Para coordinar estado compartido entre múltiples componentes de un workspace (documentos, selección activa, modo de vista, autoguardado).
- **Estructura:** `src/app/core/state/<domain>.store.ts`.
- **Convenciones de nombres:** `<Domain>Store`, `providedIn: 'root'`, señales base (`signal()`) y derivadas (`computed()`).
- **Responsabilidades:** Coordinar repositorio, retención, autoguardado con debounce, sincronización entre pestañas (`BroadcastChannel`) y estados de error.
- **Dependencias permitidas:** Repositorios (`core/persistence/*`), servicios de dominio (`core/retention/*`, `core/markdown/*`).
- **Restricciones:** No manipular DOM directamente ni marcar `saved` antes de que IndexedDB confirme la escritura.
- **Ejemplo funcional:** `src/app/core/state/workspace.store.ts`.
- **Estrategia de pruebas:** Integración con `fake-indexeddb` + E2E de recarga y persistencia.
- **Criterios de aceptación:** Limpia temporizadores en `DestroyRef`, protege cambios pendientes al cambiar de documento y maneja `StorageQuotaError`.
- **Antipatrones:** Mutar arrays en sitio dentro de señales o introducir NgRx para estado de usuario único.
