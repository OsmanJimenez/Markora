# Guía de Contribución — Markora

## Requisitos

- Node.js 24+ y npm 11+.

## Flujo local

1. Instalar dependencias de forma reproducible: `npm ci`.
2. Levantar el entorno de desarrollo: `npm start` (`http://localhost:4320`).
3. Validar componentes aislados en el Playground: `http://localhost:4320/#/playground`.
4. Antes de proponer cambios, ejecutar:
   ```bash
   npm run typecheck
   npm run test
   npm run build
   npm run test:e2e
   ```

## Convenciones

- Consultar `AGENTS.md`, `skills/markora-development/SKILL.md` y el arquetipo correspondiente en `docs/archetypes/` antes de crear archivos nuevos.
- Usar **exclusivamente datos sintéticos** en pruebas, fixtures y documentación. Nunca incluir reportes corporativos reales ni secretos.
- No introducir dependencias que requieran red en tiempo de ejecución ni backends remotos.
