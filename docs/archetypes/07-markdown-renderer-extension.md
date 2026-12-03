# Arquetipo 07: Markdown Renderer Extension

- **Propósito:** Extender `markdown-it` de forma determinista y segura (mapeo de líneas, checklists, alertas GitHub, bloqueo de imágenes, resaltado de código).
- **Cuándo utilizarlo:** Al agregar una regla de renderizado Markdown que preserve la seguridad y trazabilidad por línea.
- **Estructura:** Métodos de configuración privados en `src/app/core/markdown/markdown-render.service.ts` (o módulos dedicados en `src/app/core/markdown/`).
- **Convenciones de nombres:** Reglas con prefijo `mk_` (ej. `mk_task_lists`, `mk_github_alerts`) y clases CSS `mk-*`.
- **Responsabilidades:** Transformar tokens de `markdown-it`, emitir `data-source-line` y pasar siempre el resultado por `sanitizeMarkdownHtml()`.
- **Dependencias permitidas:** `markdown-it`, `highlight.js/lib/common`, `html-sanitizer.ts`.
- **Restricciones:** Prohibido habilitar `html: true`; prohibido emitir `<img>` con URLs externas; cualquier atributo nuevo debe declararse explícitamente en `ALLOWED_ATTR` de `html-sanitizer.ts`.
- **Ejemplo funcional:** `configureTaskListsPlugin()` y `configureGitHubAlertsPlugin()` en `src/app/core/markdown/markdown-render.service.ts`.
- **Estrategia de pruebas:** Pruebas unitarias en `markdown.spec.ts` incluyendo payloads maliciosos y casos borde.
- **Criterios de aceptación:** Salida sanitizada, sin XSS, sin peticiones externas, con `data-source-line` válido.
- **Antipatrones:** Usar regex frágiles sobre HTML final o deshabilitar reglas de DOMPurify para hacer funcionar un plugin.
