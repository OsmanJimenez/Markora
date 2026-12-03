# Arquetipo 02: Standalone Component

- **Propósito:** Proveer una unidad de UI reutilizable, declarativa y desacoplada del estado global.
- **Cuándo utilizarlo:** Cuando Atralume no ofrece el patrón exacto (ej. `SplitPaneComponent`, `TocPanelComponent`, `ConfirmDialogComponent`).
- **Estructura:** Archivo único o trío `.ts/.html/.scss` bajo `src/app/shared/components/<name>/` o `src/app/features/<feature>/components/`.
- **Convenciones de nombres:** Selector `mk-<name>`, clase `<Name>Component`, `standalone: true`, `ChangeDetectionStrategy.OnPush`.
- **Responsabilidades:** Recibir datos por `input()` / `model()`, emitir eventos por `output()` y gestionar accesibilidad local (ARIA, foco, teclado).
- **Dependencias permitidas:** `@angular/core`, `@osmanjimenez/atralume/*`, tipos de `core/models/*`.
- **Restricciones:** Sin efectos secundarios de red ni persistencia directa.
- **Ejemplo funcional:** `src/app/shared/components/split-pane/split-pane.component.ts`.
- **Estrategia de pruebas:** Pruebas unitarias de lógica pura asociada y verificación en Playground + E2E.
- **Criterios de aceptación:** Inputs tipados estrictamente, soporta tema claro y oscuro vía tokens `--mk-*`, navegable con teclado.
- **Antipatrones:** Reconstruir botones/selectores que ya provee Atralume o usar colores hexadecimales fijos en vez de tokens CSS.
