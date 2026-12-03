# Architecture Decision Records (ADRs)

## Índice

- [ADR-001: Análisis de editores Markdown open source y decisiones de diseño](#adr-001)
- [ADR-002: CodeMirror 6 + Markdown-it + DOMPurify frente a WYSIWYG](#adr-002)
- [ADR-003: SplitPaneComponent accesible propio frente a angular-split](#adr-003)
- [ADR-004: Evaluación de Mermaid como extensión opcional](#adr-004)
- [ADR-005: Retención local de 30 días y limitaciones de ejecución offline](#adr-005)
- [ADR-006: Despliegue en GitHub Pages, HashLocationStrategy y origen dedicado](#adr-006)
- [ADR-007: Fase 2 — Mermaid local con carga diferida y seguridad estricta](#adr-007)
- [ADR-008: Fase 2 — Motor de diagnósticos nativo de navegador + @codemirror/lint frente a markdownlint](#adr-008)
- [ADR-009: Fase 2 — Evaluación y diferimiento de KaTeX](#adr-009)
- [ADR-010: Fase 2 — Prettier Standalone diferido y Turndown con reglas GFM propias](#adr-010)

---

## ADR-001: Análisis de editores Markdown open source y decisiones de diseño {#adr-001}

**Estado:** Aceptada

### Proyectos analizados

| Proyecto | Decisiones adoptadas en Markora | Decisiones descartadas y motivo |
| --- | --- | --- |
| `benweet/stackedit` | Vista dividida con sincronización de desplazamiento basada en correspondencia de bloques/líneas y navegación por encabezados. | Sincronización cloud (Google Drive, GitHub, Dropbox), cuentas y cintas de herramientas densas: violan la política local-first y \$0. |
| `privapps/stackedit-serverless` | Filosofía 100% estática en navegador, búsqueda local en libreta sin backend y persistencia local automática. | Carpetas anidadas y sincronización compleja de espacios: innecesarias para una libreta temporal de Code Reviews. |
| `Vanessa219/vditor` | Separación clara de modos de visualización (Editor, Dividido, Lectura) y soporte robusto de GFM (tablas, checklists, código). | Modo WYSIWYG/IR, gráficos pesados y dependencias CDN por defecto: aumentan complejidad y superficie de riesgo. |
| `Ionaru/easy-markdown-editor` | Barra de formato compacta y atajos de teclado directos para insertar encabezados, listas, enlaces y código. | Arquitectura basada en CodeMirror 5 legacy y vista previa basada en porcentaje simple. |
| `marktext/marktext` | Estética limpia, tipografía legible de lectura enfocada y excelente jerarquía visual para revisión prolongada. | Aplicación Electron de escritorio y edición WYSIWYG pura que oculta el Markdown real. |
| `Clevis22/SplitMark` | Enfoque ligero, cero tracking, paneles redimensionables, importación/exportación directa y foco en privacidad. | Uso de Showdown sin capa estricta de sanitización DOMPurify ni IndexedDB versionado. |

---

## ADR-002: CodeMirror 6 + Markdown-it + DOMPurify frente a WYSIWYG {#adr-002}

**Estado:** Aceptada  
**Decisión:** Mantener Markdown como fuente de verdad única editada en CodeMirror 6 y renderizada con `markdown-it` (`html: false`) + `highlight.js` + `DOMPurify`.  
**Motivo:** En Code Reviews el desarrollador necesita control exacto sobre el texto Markdown, diff limpio con `@codemirror/merge` y garantías fuertes contra XSS.

---

## ADR-003: SplitPaneComponent accesible propio frente a angular-split {#adr-003}

**Estado:** Aceptada  
**Decisión:** Implementar `SplitPaneComponent` (`src/app/shared/components/split-pane/split-pane.component.ts`) usando Pointer Events y teclado (`role="separator"`, `aria-valuenow`, `ArrowLeft/ArrowRight`, doble clic 50/50) en lugar de instalar `angular-split`.  
**Motivo:** Atralume 0.2.5 no incluye un divisor de paneles, y `angular-split` añade riesgo de incompatibilidad de `peerDependencies` con Angular 22.2.4. El componente propio pesa < 4 KB, es 100% standalone y cumple WCAG AA.

---

## ADR-004: Evaluación de Mermaid como extensión opcional {#adr-004}

**Estado:** Aceptada (Diferida)  
**Decisión:** No incluir `mermaid` en el bundle inicial v0.1.0; mantener los bloques ` ```mermaid ` renderizados como código con resaltado y botón de copiado.  
**Motivo:** Empaquetar `mermaid` offline añade ~2.5 MB al caché del Service Worker y superficie adicional de renderizado SVG, mientras que los reportes de Code Review priorizan tablas, checklists, código y diff. Si en una versión futura se demuestra necesidad real, se cargará de forma diferida (`import('mermaid')`) con `securityLevel: 'strict'` y caché lazy.

---

## ADR-005: Retención local de 30 días y limitaciones de ejecución offline {#adr-005}

**Estado:** Aceptada  
**Decisión:** `expiresAt = createdAt + 30d` inmutable ante ediciones, purga física en IndexedDB en arranque/foco/visibilidad/intervalo y filtrado inmediato en repositorio.  
**Motivo:** Garantiza el carácter temporal de la libreta sin recurrir a servidores externos. Se documenta explícitamente que el navegador no ejecuta purgas mientras la app está cerrada.

---

## ADR-006: Despliegue en GitHub Pages, HashLocationStrategy y origen dedicado {#adr-006}

**Estado:** Propuesta / Aceptada  
**Decisión:** Usar `withHashLocation()` para evitar dependencia de redirecciones 404 del servidor y soportar tanto `/Markora/` como dominio personalizado mediante `BASE_HREF`. Se propone `markora.osmanjimenez.dev` como origen dedicado para aislar IndexedDB (sujeto a confirmación del propietario antes de tocar DNS).

---

## ADR-007: Fase 2 — Mermaid local con carga diferida y seguridad estricta {#adr-007}

**Estado:** Aceptada (reemplaza el diferimiento de ADR-004)  
**Decisión:** Incorporar `mermaid@12.4.1` (MIT) cargado exclusivamente mediante `import('mermaid')` dinámico dentro de `MermaidRendererService` solo cuando el documento contiene un bloque ` ```mermaid `.  
**Seguridad y rendimiento:** Se fuerza `securityLevel: 'strict'`, `startOnLoad: false`, `flowchart: { htmlLabels: false }`, se eliminan directivas `%%{init:...}%%` y `click`, se impone límite de 20 000 caracteres, se sanitiza el SVG con DOMPurify y se memoriza por hash en memoria. Impacto en el bundle inicial: **0 bytes**.

---

## ADR-008: Fase 2 — Motor de diagnósticos nativo de navegador + `@codemirror/lint` frente a `markdownlint` {#adr-008}

**Estado:** Aceptada  
**Decisión:** Implementar `analyzeMarkdownDiagnostics()` (`src/app/core/markdown/diagnostics.engine.ts`) en TypeScript puro sin polyfills de Node.js, integrado directamente con `@codemirror/lint` y el panel bajo demanda `DiagnosticsPanelComponent`.  
**Motivo:** Ejecuta en < 2 ms, ofrece Quick Fixes en 1 clic (`MD001`, `MD018`, `MD040`, `MD056`, `MK-FENCE`, `MD009`), diferencia errores, advertencias y reglas de estilo desactivables, y evita arrastrar dependencias Node de `markdownlint`.

---

## ADR-009: Fase 2 — Evaluación y diferimiento de KaTeX {#adr-009}

**Estado:** Aceptada (Diferida)  
**Decisión:** No incorporar `katex` en Fase 2.  
**Motivo:** `katex` añade ~300 KB y ~20 archivos de fuentes `.woff2` al caché offline PWA, lo cual penaliza a la mayoría de usuarios técnicos que priorizan documentación, tablas, código, diff y diagramas Mermaid. Si se solicita explícitamente en Fase 3, se cargará de forma diferida con fuentes locales empaquetadas.

---

## ADR-010: Fase 2 — Prettier Standalone diferido y Turndown con reglas GFM propias {#adr-010}

**Estado:** Aceptada  
**Decisión:** Cargar `prettier/standalone` y `prettier/plugins/markdown` bajo demanda (`MarkdownFormatterService`) para formateo explícito y reversible; usar `turndown@7.2.5` con reglas GFM propias (tablas, tachado, task lists, bloques de código) precedido siempre por sanitización DOMPurify (`ClipboardSmartService`).  
**Motivo:** Cero bytes de Prettier en el bundle inicial y cero dependencia de forks no mantenidos de `turndown-plugin-gfm`.
