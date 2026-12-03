# Arquetipo 01: Feature

- **Propósito:** Encapsular un flujo de usuario completo en una carpeta autocontenida.
- **Cuándo utilizarlo:** Al crear una vista principal o módulo funcional independiente (ej. `workspace`, `playground`).
- **Estructura:**
  ```text
  src/app/features/<feature>/
  ├── <feature>-shell.component.ts
  ├── <feature>-shell.component.html
  ├── <feature>-shell.component.scss
  └── components/
  ```
- **Convenciones de nombres:** Carpeta en `kebab-case`, selector con prefijo `mk-`, componente raíz `<Feature>ShellComponent`.
- **Responsabilidades:** Orquestar subcomponentes presentacionales, enlazar señales del store y manejar atajos de teclado del espacio de trabajo.
- **Dependencias permitidas:** `core/state/*`, `core/io/*`, `core/models/*`, `shared/components/*`, `@osmanjimenez/atralume/*`.
- **Restricciones:** Nunca acceder directamente a Dexie/IndexedDB ni contener lógica de sanitización HTML.
- **Ejemplo funcional:** `src/app/features/workspace/workspace-shell.component.ts`.
- **Estrategia de pruebas:** Pruebas E2E en `e2e/markora.spec.ts` cubriendo los flujos completos de usuario.
- **Criterios de aceptación:** Compila en modo estricto, usa `ChangeDetectionStrategy.OnPush`, accesible por teclado y responsive.
- **Antipatrones:** Mezclar lógica de IndexedDB dentro del shell o duplicar estado ya existente en `WorkspaceStore`.
