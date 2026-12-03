# UX, Design System & Playground — Markora

- **Sistema de diseño:** `@osmanjimenez/atralume` (`AtralumeButton`, `AtralumeIconButton`, `AtralumeIcon`, `AtralumeContentSwitcher`) + tokens semánticos `--mk-*` mapeados a `--atr-sys-*`.
- **Temas:** Claro, Oscuro y Sistema (`data-atr-theme` en `<html>`), persistido en `localStorage` y sincronizado dinámicamente con CodeMirror 6.
- **Modos de visualización:** Editor, Dividido (default escritorio con `SplitPaneComponent` redimensionable por puntero y teclado) y Lectura (maximiza espacio y oculta herramientas de edición). En móvil (`<= 900px`) alterna entre Editor y Lectura.
- **Accesibilidad:** Foco visible (`:focus-visible`), `role="separator"` con `ArrowLeft/ArrowRight` en el divisor, `role="alertdialog"` en confirmaciones, `aria-label` explícitos en botones de icono y región `role="status"` para notificaciones.
- **Playground (`/#/playground`):** Disponible solo en desarrollo (`environment.enablePlayground`), 100% en memoria con fixtures sintéticos, sin tocar IndexedDB.
