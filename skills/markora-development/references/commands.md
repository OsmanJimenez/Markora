# Registro de Comandos y Paleta — Markora

- **Registro centralizado:** `CommandRegistryService` (`src/app/core/commands/command-registry.service.ts`) define `id`, `name`, `description`, `category`, `shortcut?`, `when?()` y `run()`.
- **Paleta (`CommandPaletteModalComponent`):** Accesible con `Ctrl+Shift+P` o `F1`; soporta filtrado, `ArrowUp`/`ArrowDown`, `Enter`, `Escape` y muestra comandos deshabilitados según contexto.
- **Regla:** No duplicar lógica de negocio entre barra superior, atajos y paleta; delegar a los mismos métodos registrados en `WorkspaceShellComponent.registerWorkspaceCommands()`.
