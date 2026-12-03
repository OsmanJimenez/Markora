---
name: markora-development
description: Guía especializada para diseñar, mantener, probar y desplegar Markora, un espacio de trabajo Markdown local-first en Angular 22 + Atralume + CodeMirror 6 + Dexie/IndexedDB. Úsala cuando trabajes en edición avanzada, source mapping, tablas visuales, pegado inteligente, Mermaid, diagnósticos, Prettier, paleta de comandos, seguridad, PWA offline o GitHub Pages en Markora.
license: MIT
compatibility: Requiere Node.js 24+ y el repositorio Markora. 100% local, sin dependencias de servicios externos.
metadata:
  author: markora
  version: "2.0.0"
  category: frontend-engineering
  aivora-reference-version: "1.0.0"
  aivora-schema-version: "1.0"
---

# Markora Development Skill (v2.0.0)

Skill de ingeniería para evolucionar **Markora**, espacio de trabajo Markdown generalista, local-first y de costo \$0.

## Principios No Negociables

1. **Zero-backend, zero-telemetry:** Cero llamadas de red originadas por documentos; cero CDNs en runtime; costo \$0.
2. **Markdown como fuente de verdad:** Toda edición (checklists, tablas visuales, secciones, quick fixes, formateo) se ejecuta como transacción reversible sobre el Markdown en CodeMirror/IndexedDB.
3. **Retención estricta de 30 días:** `expiresAt = createdAt + 30d`, inmutable ante ediciones, con purga física y advertencia a los 3 días.
4. **Sanitización defensiva:** `markdown-it` con `html: false`, bloqueo de imágenes externas, DOMPurify estricto en HTML/SVG, `securityLevel: 'strict'` en Mermaid y CSP estricta. Nunca usar `bypassSecurityTrustHtml`.
5. **Rendimiento diferido:** `mermaid` y `prettier` se cargan con `import()` dinámico para proteger el bundle inicial.
6. **Atralume primero:** Reutilizar componentes y tokens de `@osmanjimenez/atralume`.

## Referencias Bajo Demanda (Progressive Disclosure)

- Arquitectura y flujo de datos: `references/architecture.md`
- Reglas y exclusiones del proyecto: `references/project-rules.md`
- Mapa de arquetipos (`docs/archetypes/`): `references/archetypes.md`
- Editor CodeMirror 6, preview, scroll sync y diff: `references/editor.md`
- Source Mapping, navegación bidireccional y transformaciones: `references/source-mapping.md`
- Registro de comandos y Paleta: `references/commands.md`
- Diagnósticos Markdown y Prettier: `references/diagnostics.md`
- Pegado inteligente (HTML -> Markdown y TSV): `references/clipboard.md`
- Persistencia IndexedDB/Dexie y retención 30 días: `references/persistence.md`
- Seguridad, sanitización, Mermaid y CSP: `references/security.md`
- UX, Atralume, accesibilidad y Playground: `references/ux.md`
- Estrategia de pruebas (Vitest + Playwright): `references/testing.md`
- PWA offline y despliegue GitHub Pages: `references/deployment.md`

## Flujo de Trabajo

1. Revisar `AGENTS.md` y la referencia aplicable de `references/`.
2. Consultar los arquetipos en `docs/archetypes/` antes de crear nuevos módulos.
3. Implementar con standalone components, Angular Signals y TypeScript estricto.
4. Ejecutar `npm run typecheck`, `npm run test`, `npm run build:pages` y `npm run test:e2e`.
