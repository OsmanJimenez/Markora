# Arquitectura de Markora

## 1. Objetivo y alcance

Markora es una aplicación Angular 22 standalone, **local-first**, de usuario único y costo de infraestructura **\$0**, diseñada para visualizar, editar, validar y exportar reportes de Code Review en Markdown.

## 2. Arquitectura de capas

```mermaid
flowchart LR
  UI["WorkspaceShell & Subcomponentes (Atralume)"] --> Store["WorkspaceStore (Angular Signals)"]
  Store --> Renderer["MarkdownRenderService (markdown-it + hljs + DOMPurify)"]
  Store --> Retention["DocumentRetentionService (30 días)"]
  Store --> Repo["IndexedDbDocumentRepository"]
  Repo --> DB["DatabaseService (Dexie / IndexedDB)"]
  UI --> IO["FileImportService / FileExportService"]
  App["AppComponent"] --> Theme["ThemeService"]
  App --> PWA["PwaUpdateService (SwUpdate)"]
```

## 3. Flujo de información

1. **Arranque seguro:** Antes de mostrar la libreta, `WorkspaceStore.initialize()` invoca `DocumentRetentionService.purgeExpired()` para eliminar físicamente de IndexedDB cualquier documento con `expiresAt <= Date.now()`.
2. **Fuente de verdad única:** El contenido Markdown almacenado en IndexedDB es siempre la única fuente de verdad. Marcar un checkbox en la vista previa ejecuta `toggleTaskAtLine(markdown, line)` y actualiza el texto Markdown, nunca el HTML renderizado.
3. **Autoguardado confirmado:** Las ediciones se escriben con debounce (`400ms`) vía `IndexedDbDocumentRepository.update()`. El estado visual no cambia a `Guardado localmente` hasta que IndexedDB resuelve la promesa.
4. **Conflictos entre pestañas:** `BroadcastChannel('markora-workspace-sync')` detecta ediciones o eliminaciones del documento activo desde otra pestaña del mismo origen y presenta un banner explícito para recargar.

## 4. Modelo de almacenamiento

```typescript
export interface MarkdownDocument {
  id: string;
  title: string;
  content: string;
  originalContent?: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}
```

- **IndexedDB (`markora-local-db`, v1):** Almacena exclusivamente los documentos (`id, updatedAt, expiresAt, createdAt, title`).
- **`localStorage`:** Almacena únicamente preferencias visuales no sensibles (`markora:theme`, `markora:settings`, `markora:activeDocId`).

## 5. Política de retención (30 días)

- `expiresAt = createdAt + 30 * 24 * 60 * 60 * 1000`.
- La edición actualiza `updatedAt` pero **jamás** extiende `expiresAt`.
- La limpieza corre al iniciar, al recuperar foco (`focus`), al volver de suspensión (`visibilitychange`) y cada 5 minutos mientras la app está abierta.
- Advertencia visual cuando restan `<= 3` días, con acción directa para descargar `.md`.
- **Limitación conocida del navegador:** Los navegadores web no garantizan la ejecución de tareas programadas cuando la aplicación está completamente cerrada; por eso toda consulta filtra documentos vencidos de inmediato antes de exponerlos y purga en el siguiente arranque.

## 6. Uso offline y actualizaciones PWA

- `ngsw-config.json` precachea únicamente el app shell y activos estáticos locales (JS, CSS, `manifest.webmanifest`, `favicon.svg`).
- El Service Worker nunca almacena documentos del usuario.
- `PwaUpdateService` detecta `VERSION_READY`, notifica al usuario y recarga bajo demanda preservando íntegramente IndexedDB.
