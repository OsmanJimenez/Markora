# Persistence & 30-Day Retention — Markora

- **Base de datos:** `MarkoraDexieDatabase` (`markora-local-db`, versión 1) con tabla `documents` indexada por `id, updatedAt, expiresAt, createdAt, title`.
- **Modelo `MarkdownDocument`:** `id`, `title`, `content`, `originalContent?`, `createdAt`, `updatedAt`, `expiresAt`.
- **Retención:** `expiresAt = createdAt + 30 * 24 * 60 * 60 * 1000`. `update()` preserva siempre `createdAt` y `expiresAt`.
- **Limpieza:** `purgeExpired()` se ejecuta antes de cargar la libreta, al recuperar el foco (`focus`), al volver visible (`visibilitychange`) y cada 5 minutos mientras la app está activa.
- **Exclusión inmediata:** `listActive`, `getActiveById` y `countActive` filtran documentos vencidos incluso antes de la purga física.
- **Advertencia:** `isExpiringSoon` alerta cuando faltan <= 3 días y ofrece descarga `.md`.
- **Conflictos entre pestañas:** `BroadcastChannel('markora-workspace-sync')` notifica ediciones o eliminaciones concurrentes del documento activo.
