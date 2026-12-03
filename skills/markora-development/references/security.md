# Security & Privacy — Markora

- **Markdown no confiable:** `markdown-it` configurado con `html: false`.
- **Bloqueo de imágenes externas:** La regla `md.renderer.rules.image` reemplaza imágenes por un placeholder inerte antes de generar `<img>`, impidiendo solicitudes HTTP externas.
- **Sanitización:** `sanitizeMarkdownHtml()` en `src/app/core/markdown/html-sanitizer.ts` aplica DOMPurify con lista blanca estricta de etiquetas y atributos, `FORBID_TAGS` (`script`, `iframe`, `form`, `img`, `svg`, `style`, etc.), y validación de protocolos (`http:`, `https:`, `mailto:`, `#anchor`).
- **Prohibido `bypassSecurityTrustHtml`:** Nunca evadir sanitización; `MarkdownPreviewComponent` únicamente renderiza cadenas devueltas por `sanitizeMarkdownHtml()`.
- **Content Security Policy (`src/index.html`):** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'none';`.
- **Limitaciones documentadas:** IndexedDB no incluye cifrado propio de aplicación y es accesible desde cualquier script ejecutado bajo el mismo origen web; por ello se recomienda un origen dedicado (`markora.osmanjimenez.dev`).
