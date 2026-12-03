# Arquetipo 14: E2E Test

- **Propósito:** Verificar flujos reales de extremo a extremo en un navegador Chromium real, incluyendo auditoría de red y persistencia.
- **Cuándo utilizarlo:** Flujos críticos de usuario: importar, editar, checklists, búsqueda, diff, descargar, recargar, expirar, móvil y cero tráfico externo.
- **Estructura:** `e2e/*.spec.ts` y `playwright.config.ts`.
- **Convenciones de nombres:** `e2e/<capability>.spec.ts`.
- **Responsabilidades:** Levantar el servidor local, ejecutar acciones reales de usuario, interceptar `page.on('request')` para confirmar cero peticiones externas y validar IndexedDB tras recarga.
- **Dependencias permitidas:** `@playwright/test`.
- **Restricciones:** Usar exclusivamente fixtures Markdown sintéticos en memoria; nunca apuntar a servicios externos.
- **Ejemplo funcional:** `e2e/markora.spec.ts`.
- **Estrategia de pruebas:** `npm run test:e2e`.
- **Criterios de aceptación:** 100% determinista, sin `waitForTimeout` arbitrarios, verifica cero solicitudes salientes.
- **Antipatrones:** Usar selectores frágiles dependientes de clases generadas o guardar archivos temporales en el repo.
