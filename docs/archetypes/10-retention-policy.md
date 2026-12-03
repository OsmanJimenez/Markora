# Arquetipo 10: Retention Policy

- **Propósito:** Garantizar el ciclo de vida temporal de 30 días de todos los documentos locales y sus copias originales.
- **Cuándo utilizarlo:** Cualquier operación que cree, consulte, filtre, advierta o purgue documentos.
- **Estructura:** Funciones puras en `src/app/core/retention/retention-policy.ts` + servicio de ciclo de vida `src/app/core/retention/document-retention.service.ts`.
- **Convenciones de nombres:** Constantes `RETENTION_DAYS`, `EXPIRING_SOON_DAYS`; funciones `computeExpiresAt`, `isDocumentExpired`, `isExpiringSoon`, `getDaysRemaining`.
- **Responsabilidades:** Calcular `expiresAt = createdAt + 30d`, excluir vencidos al instante, purgar físicamente de IndexedDB al iniciar, al recuperar foco, al volver visible y cada 5 minutos.
- **Dependencias permitidas:** `IndexedDbDocumentRepository`, `core/models/*`.
- **Restricciones:** La edición nunca puede modificar `expiresAt`; no crear papelera para expirados; no usar servicios externos para purgas en segundo plano.
- **Ejemplo funcional:** `retention-policy.ts` y `DocumentRetentionService.startLifecycleWatch()`.
- **Estrategia de pruebas:** Unitarias (`retention.spec.ts`), integración (`persistence.spec.ts`) y E2E con expiración simulada (`e2e/markora.spec.ts`).
- **Criterios de aceptación:** Cero documentos expirados visibles; advertencia clara a <= 3 días con botón de descarga.
- **Antipatrones:** Usar `updatedAt` para extender vencimiento o mover expirados a una bandera `deleted: true` en lugar de eliminarlos físicamente.
