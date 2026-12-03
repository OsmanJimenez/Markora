# Seguridad, Privacidad y Limitaciones Conocidas

## 1. Modelo de amenazas

Todo documento Markdown importado o pegado en Markora se considera **contenido potencialmente hostil o no confiable**.

## 2. Capas de defensa implementadas

1. **HTML arbitrario deshabilitado:** `markdown-it` se instancia con `html: false`, impidiendo la interpretación directa de etiquetas HTML incrustadas.
2. **Bloqueo preventivo de imágenes y medios externos:** La regla `md.renderer.rules.image` sustituye cualquier imagen Markdown por un marcador inerte `<span class="mk-blocked-media">` antes de generar `<img>`, evitando fugas de IP, tracking pixels o solicitudes salientes.
3. **Sanitización estricta con DOMPurify (`html-sanitizer.ts`):**
   - Lista blanca explícita de etiquetas y atributos seguros.
   - Bloqueo explícito (`FORBID_TAGS` / `FORBID_ATTR`) de `script`, `iframe`, `object`, `embed`, `form`, `style`, `img`, `svg`, `src`, `srcset`, `onclick`, `onerror`, etc.
   - Validación estricta de protocolos de enlace (`http:`, `https:`, `mailto:` y anclas `#id`); bloqueo de `javascript:`, `vbscript:`, `data:`, `file:` y URLs protocol-relative `//`.
   - Enlaces externos forzados con `target="_blank" rel="noopener noreferrer nofollow"`.
4. **Prohibición de `bypassSecurityTrustHtml`:** Ningún componente usa `DomSanitizer.bypassSecurityTrustHtml`. `MarkdownPreviewComponent` únicamente renderiza la salida validada de `sanitizeMarkdownHtml()`.
5. **Content Security Policy (`src/index.html`):**
   ```
   default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
   img-src 'self' data:; font-src 'self' data:; connect-src 'self';
   object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'none';
   ```
6. **Cero fugas en canales auxiliares:** Ningún contenido documental se escribe en URLs, query strings, parámetros de ruta, logs de consola, Cache Storage ni repositorios Git.

## 3. Limitaciones reales documentadas

- **Sin cifrado propio en IndexedDB:** IndexedDB almacena los documentos en texto claro dentro del perfil local del navegador (protegido únicamente por los permisos del sistema operativo y el cifrado de disco del equipo).
- **Aislamiento por origen web:** Cualquier aplicación alojada bajo el mismo origen (`protocolo + host + puerto`) comparte el espacio IndexedDB. Por ello se recomienda desplegar Markora en un origen dedicado (propuesta: `markora.osmanjimenez.dev`) en lugar de compartir un dominio con otras aplicaciones no confiables.
- **Ejecución offline de limpieza:** Mientras la pestaña/PWA está completamente cerrada, el navegador no ejecuta JavaScript en segundo plano; la eliminación física ocurre al abrir la app y los registros vencidos nunca se exponen en consultas.
- **Portapapeles enriquecido:** Algunos navegadores o contextos no HTTPS restringen `navigator.clipboard.write` / `readText`; Markora degrada limpiamente a texto plano o indica usar `Ctrl+V`.
