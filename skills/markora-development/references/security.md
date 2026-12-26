# Security & Privacy — Markora

- **Markdown no confiable:** `markdown-it` configurado con `html: false`.
- **Bloqueo de imágenes externas:** La regla `md.renderer.rules.image` reemplaza imágenes por URL por un placeholder inerte; permite exclusivamente PNG/JPEG/WebP autocontenidos de tamaño y dimensiones acotados, con validación repetida del MIME y cabecera raster. Las imágenes no navegan ni se descargan desde un servidor.
- **Sanitización:** `sanitizeMarkdownHtml()` en `src/app/core/markdown/html-sanitizer.ts` aplica DOMPurify con lista blanca estricta de etiquetas y atributos, `FORBID_TAGS` (`script`, `iframe`, `form`, `svg`, `style`, etc.), y validación de protocolos (`http:`, `https:`, `mailto:`, `#anchor`).
- **Prohibido `bypassSecurityTrustHtml`:** Nunca evadir sanitización; `MarkdownPreviewComponent` únicamente renderiza cadenas devueltas por `sanitizeMarkdownHtml()`.
- **Content Security Policy (`src/index.html`):** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'none';`.
- **Limitaciones documentadas:** IndexedDB no incluye cifrado propio de aplicación y es accesible desde cualquier script ejecutado bajo el mismo origen web; por ello se recomienda un origen dedicado (`markora.osmanjimenez.dev`).

- Un `img` solo sobrevive a la sanitización si su `src` es una data URI raster validada. Enlaces data:, srcset, HTML crudo, SVG pegado y recursos Mermaid externos permanecen bloqueados. Mermaid usa `htmlLabels: false` global y elimina configuraciones YAML no confiables.
