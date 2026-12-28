# AGENTS.md — Markora Engineering Policy

## Propósito del repositorio

Markora es un espacio de trabajo **local-first** para escribir, editar, visualizar, navegar, transformar y exportar documentos Markdown con total privacidad y costo de infraestructura **\$0**.

## Reglas no negociables

1. **Costo cero y 100% local:** Nunca introducir backend, APIs remotas de producto, bases de datos cloud, Cloudflare Workers/D1/R2/KV, autenticación, sincronización, telemetría ni analytics. Única excepción de transporte: el usuario puede comprobar y descargar explícitamente un bundle web cifrado y firmado del repositorio oficial y un manifiesto HTTPS fijo, exclusivamente en sideload Android con anclajes inmutables habilitados por el propietario. Ningún contenido documental ni identificador de usuario sale del dispositivo; sin telemetría, consulta automática, API de terceros ni permisos de red en builds ordinarios/Play.
2. **Privacidad documental estricta:** Ningún contenido, título, búsqueda, portapapeles ni archivo del usuario puede salir del navegador ni escribirse en URLs de navegación, query strings, logs, Cache Storage o Git. Única excepción local: adjuntos raster autocontenidos en el Markdown mediante data URI validada, nunca como URL de navegación ni enlace.
3. **Markdown como fuente de verdad:** Toda transformación (checklists, tablas, secciones, formateo, quick fixes) se ejecuta como transacción reversible sobre el Markdown original, nunca sobre HTML renderizado.
4. **Seguridad Markdown y Mermaid:** Tratar todo Markdown, HTML pegado y diagrama Mermaid como entrada no confiable. Mantener `html: false`, sanitización estricta con DOMPurify, bloqueo de imágenes externas y SVG/HTML pegados, excepción raster PNG/JPEG/WebP autocontenida y validada con límites, `securityLevel: 'strict'` en Mermaid y CSP estricta. Nunca usar `bypassSecurityTrustHtml`.
5. **Retención local de 30 días:** `expiresAt = createdAt + 30 * 24 * 60 * 60 * 1000`. La edición nunca modifica `expiresAt`. Excluir y purgar físicamente documentos vencidos (incluyendo `originalContent`).
6. **Rendimiento y carga diferida:** Dependencias pesadas (`mermaid`, `prettier`) deben cargarse dinámicamente bajo demanda sin engrosar el bundle inicial.
7. **Sistema de diseño:** Priorizar `@osmanjimenez/atralume` y sus tokens semánticos. No cargar fuentes, iconos ni estilos desde CDNs.
8. **Alcance acotado:** No convertir Markora en gestor de conocimiento, gestor de proyectos, clon de Notion, herramienta colaborativa ni editor WYSIWYG independiente.
9. **Datos sintéticos:** Las pruebas y el Playground usan exclusivamente datos sintéticos.

## Skills y referencias

- Skill del proyecto: `skills/markora-development/SKILL.md` (v2.0.0)
- Arquetipos obligatorios: `docs/archetypes/`
- Decisiones de arquitectura (ADR): `docs/adrs/`
- Sistema de diseño: `atralume-design-system`

## Comandos de verificación

- `npm run typecheck` — Verificación estricta de TypeScript (app + specs)
- `npm run test` — Pruebas unitarias e integración con Vitest + fake-indexeddb
- `npm run build` / `npm run build:pages` — Build de producción con Angular Service Worker
- `npm run test:e2e` — Pruebas E2E con Playwright
