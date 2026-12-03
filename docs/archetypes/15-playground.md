# Arquetipo 15: Playground

- **Propósito:** Proveer un entorno visual local aislado para validar editor, preview, split pane, temas, tablas, checklists, diff, búsqueda, estados vacíos, errores y documentos extensos.
- **Cuándo utilizarlo:** Durante el desarrollo y revisión visual/responsive de componentes UI sin contaminar la libreta real.
- **Estructura:** `src/app/features/playground/playground.component.ts`, registrado condicionalmente en `src/app/app.routes.ts` vía `environment.enablePlayground`.
- **Convenciones de nombres:** Ruta `/#/playground`, componente `PlaygroundComponent`.
- **Responsabilidades:** Cargar fixtures 100% sintéticos en memoria y permitir alternar escenarios y tema claro/oscuro.
- **Dependencias permitidas:** Componentes UI del workspace, `MarkdownRenderService`, `searchDocuments`, `toggleTaskAtLine`, `ThemeService`.
- **Restricciones:** Prohibido leer o escribir en IndexedDB (`WorkspaceStore` / `DatabaseService`); excluido del build de producción (`environment.prod.ts` -> `enablePlayground: false`).
- **Ejemplo funcional:** `src/app/features/playground/playground.component.ts`.
- **Estrategia de pruebas:** Inspección visual en navegador (escritorio y móvil) y verificación de exclusión en build productivo.
- **Criterios de aceptación:** No contamina IndexedDB, incluye todos los escenarios críticos y no aparece en el bundle final de producción.
- **Antipatrones:** Incluir reportes reales de trabajo o inyectar `WorkspaceStore` dentro del Playground.
