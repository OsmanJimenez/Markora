import { Injectable, computed, signal } from '@angular/core';

export type CommandCategory =
  | 'Documento'
  | 'Edición'
  | 'Inserción'
  | 'Visualización'
  | 'Navegación'
  | 'Exportación';

export interface MarkoraCommand {
  id: string;
  name: string;
  description: string;
  category: CommandCategory;
  shortcut?: string;
  when?: () => boolean;
  run: () => void | Promise<void>;
}

/**
 * Centralized Command Registry shared by the Command Palette, toolbar,
 * keyboard shortcuts, and contextual actions.
 */
@Injectable({ providedIn: 'root' })
export class CommandRegistryService {
  private readonly commandsSignal = signal<readonly MarkoraCommand[]>([]);

  readonly commands = this.commandsSignal.asReadonly();

  readonly availableCommands = computed(() =>
    this.commandsSignal().filter((cmd) => (cmd.when ? cmd.when() : true)),
  );

  registerAll(commands: readonly MarkoraCommand[]): () => void {
    const map = new Map<string, MarkoraCommand>();
    for (const existing of this.commandsSignal()) {
      map.set(existing.id, existing);
    }
    for (const cmd of commands) {
      map.set(cmd.id, cmd);
    }
    this.commandsSignal.set(Array.from(map.values()));

    const ids = new Set(commands.map((c) => c.id));
    return () => {
      this.commandsSignal.update((list) => list.filter((c) => !ids.has(c.id)));
    };
  }

  async execute(commandId: string): Promise<boolean> {
    const cmd = this.commandsSignal().find((c) => c.id === commandId);
    if (!cmd) {
      return false;
    }
    if (cmd.when && !cmd.when()) {
      return false;
    }
    await cmd.run();
    return true;
  }

  search(rawQuery: string): readonly MarkoraCommand[] {
    const query = rawQuery.trim().toLowerCase();
    const list = this.commandsSignal();
    if (!query) {
      return list;
    }
    return list.filter(
      (cmd) =>
        cmd.name.toLowerCase().includes(query) ||
        cmd.description.toLowerCase().includes(query) ||
        cmd.category.toLowerCase().includes(query) ||
        (cmd.shortcut?.toLowerCase().includes(query) ?? false),
    );
  }
}
