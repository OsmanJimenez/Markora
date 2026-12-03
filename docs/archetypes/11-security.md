# Arquetipo 11: Security

- **Propósito:** Proteger al usuario contra XSS, ejecución de scripts, clickjacking, tracking externo y fuga de información documental.
- **Cuándo utilizarlo:** Al modificar renderizado Markdown, manejo de enlaces, portapapeles, encabezados CSP o persistencia.
- **Estructura:** `src/app/core/markdown/html-sanitizer.ts`, reglas de seguridad en `markdown-render.service.ts` y meta CSP en `src/index.html`.
- **Convenciones de nombres:** `sanitizeMarkdownHtml()`, `isSafeLinkHref()`.
- **Responsabilidades:** Lista blanca estricta DOMPurify, bloqueo de imágenes externas, validación de protocolos, atributos `rel="noopener noreferrer nofollow"` y cumplimiento de CSP.
- **Dependencias permitidas:** `dompurify`.
- **Restricciones:** Prohibido `bypassSecurityTrustHtml`, prohibido `html: true` en `markdown-it`, prohibido almacenar documentos en URLs/logs/Cache Storage.
- **Ejemplo funcional:** `src/app/core/markdown/html-sanitizer.ts`.
- **Estrategia de pruebas:** Payloads XSS y tracking pixels en `markdown.spec.ts` + inspección de red en `e2e/markora.spec.ts`.
- **Criterios de aceptación:** Cero ejecución de scripts y cero solicitudes salientes derivadas del contenido Markdown.
- **Antipatrones:** Lista negra incompleta en lugar de lista blanca o permitir `img[src]` hacia dominios externos.
