# Project Rules — Markora

## Reglas obligatorias

- Costo \$0 de infraestructura y operación.
- Procesamiento y almacenamiento 100% locales en IndexedDB.
- Sin backend, sin Cloudflare Workers/D1/R2/KV, sin autenticación, sin sincronización, sin telemetría ni analytics.
- Sin CDNs en tiempo de ejecución (fuentes, iconos, scripts y estilos empaquetados localmente).
- Nunca enviar documentos, títulos, búsquedas ni contenidos fuera del dispositivo.
- Nunca almacenar contenido documental en URLs, query strings, logs, Cache Storage ni Git.
- Usar exclusivamente datos sintéticos en pruebas, documentación y Playground.

## Exclusiones explícitas

No implementar usuarios, roles, bases de datos remotas, colaboración, IA, gestión de proyectos, carpetas recursivas, adjuntos, historiales ilimitados, plugins remotos ni marketplace.
