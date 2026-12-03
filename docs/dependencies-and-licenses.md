# Dependencias y Licencias

Todas las dependencias de Markora se empaquetan localmente en el build estático. No existe carga desde CDNs en tiempo de ejecución.

## Dependencias de producción (bundle inicial)

| Paquete | Versión | Propósito | Licencia |
| --- | --- | --- | --- |
| `@angular/*` (core, common, forms, router, cdk, service-worker) | `22.2.4` | Framework UI standalone, Signals y PWA Service Worker | MIT |
| `@osmanjimenez/atralume` | `^0.2.5` | Sistema de diseño principal y tokens semánticos | MIT |
| `@taiga-ui/*`, `@maskito/kit` | `^5.31.0` / `^5.6.1` | Base UI requerida por Atralume (`peerDependencies`) | Apache-2.0 |
| `@codemirror/view`, `state`, `commands`, `search`, `language`, `lang-markdown`, `language-data`, `merge`, `lint`, `@lezer/highlight` | `^6.x` / `^1.2.1` | Edición Markdown, búsqueda/reemplazo, diagnósticos, plegado y comparación Diff | MIT |
| `markdown-it`, `markdown-it-footnote` | `^14.1.0` / `^4.0.0` | Parser CommonMark/GFM extensible + notas al pie | MIT |
| `highlight.js` | `^11.11.1` | Resaltado de sintaxis offline para bloques de código | BSD-3-Clause |
| `dompurify` | `^3.2.5` | Sanitización estricta de HTML y SVG contra XSS | Apache-2.0 / MPL-2.0 |
| `turndown` | `^7.2.5` | Conversión local de HTML sanitizado a Markdown GFM | MIT |
| `dexie` | `^4.0.11` | Adaptador tipado y versionado sobre IndexedDB local | Apache-2.0 |
| `rxjs`, `tslib` | `7.8.2` / `2.8.1` | Primitivas reactivas y helpers requeridos por Angular | Apache-2.0 / 0BSD |

## Dependencias de producción (carga diferida / lazy chunks)

| Paquete | Versión | Propósito | Licencia |
| --- | --- | --- | --- |
| `mermaid` | `^12.4.1` | Renderizado local de diagramas Mermaid (`securityLevel: 'strict'`), cargado solo cuando el documento contiene un bloque `mermaid` | MIT |
| `prettier` (`prettier/standalone` + `prettier/plugins/markdown`) | `^3.10.2` | Formateo explícito y reversible de Markdown bajo demanda | MIT |

## Dependencias evaluadas y descartadas

| Paquete | Motivo de descarte |
| --- | --- |
| `markdownlint` | Dependencias orientadas a Node.js y peso innecesario frente a nuestro motor puro `diagnostics.engine.ts` integrado con `@codemirror/lint` y Quick Fixes en < 2 ms. |
| `katex` | Añade ~300 KB + 20 fuentes tipográficas al caché offline; diferido en ADR-009 hasta existir necesidad demostrada. |
| `angular-split` | Riesgo de peerDependencies con Angular 22; reemplazado por `SplitPaneComponent` propio WCAG AA (< 4 KB). |
| `turndown-plugin-gfm` | Forks comunitarios con mantenimiento desigual; reglas GFM (tablas, tachado, task lists, código) implementadas directamente en `ClipboardSmartService`. |

## Dependencias de desarrollo y pruebas

| Paquete | Versión | Propósito | Licencia |
| --- | --- | --- | --- |
| `@angular/cli`, `@angular/build`, `@angular/compiler-cli` | `22.2.4` | Compilación y dev server | MIT |
| `typescript` | `6.0.3` | Compilación en modo estricto | Apache-2.0 |
| `vitest`, `jsdom`, `fake-indexeddb`, `@types/turndown`, `@types/markdown-it` | `^4.1.11` / `^27.4.0` / `^6.0.0` | Pruebas unitarias e integración IndexedDB | MIT / Apache-2.0 |
| `@playwright/test` | `^1.58.2` | Pruebas End-to-End y auditoría de red | Apache-2.0 |
