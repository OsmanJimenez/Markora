# Markora — Local Markdown Workspace

**Tu espacio de trabajo Markdown 100% local.** Escribe, edita, visualiza, navega, transforma y exporta documentos Markdown con total privacidad — sin backend, sin cuentas, sin telemetría y con costo de infraestructura **\$0**.

## Capacidades principales

- **Editor CodeMirror 6 + Previsualización coordinada:** Vista dividida redimensionable, solo editor, solo lectura y **modo concentración** (`Esc` para salir), con sincronización de desplazamiento basada en líneas y navegación bidireccional (doble clic en cualquier bloque renderizado para localizarlo en el código fuente).
- **Acciones contextuales sobre bloques:** Selecciona un bloque en la previsualización para localizarlo, seleccionarlo, copiarlo como Markdown, duplicarlo, reordenarlo, eliminarlo o abrir el **Editor visual de tablas** (todas las transformaciones son transacciones reversibles con `Ctrl+Z`).
- **Editor visual de tablas GFM:** Edición directa de encabezados, celdas, filas, columnas, alineación (`Izq/Cen/Der`), pegado de TSV desde hojas de cálculo y vista previa del Markdown generado.
- **Navegador estructural del documento:** Árbol H1–H6 con sección activa en vivo, búsqueda de encabezados, plegado de subsecciones, copia, reordenamiento de secciones completas (incluyendo subsecciones), cambio de nivel (`H-`/`H+`) y eliminación con confirmación.
- **Pegado inteligente local:** Convierte HTML enriquecido del portapapeles (sanitizado primero con DOMPurify) a Markdown GFM con `Turndown`, detecta datos tabulares TSV para convertirlos a tabla, envuelve selecciones con URLs seguras y permite pegar como bloque de código.
- **Markdown Intelligence (local, sin IA):** Diagnósticos en el editor (`@codemirror/lint`) y panel bajo demanda (`MD001`, `MD018`, `MD024`, `MD040`, `MD042`, `MD056`, `MK-FENCE`, `MK-SEC01`, `MD009`) con **correcciones rápidas en 1 clic** y formateo explícito con **Prettier Standalone** cargado de forma diferida.
- **Compatibilidad Markdown avanzada:** GFM, tablas, checklists interactivos, notas al pie (`markdown-it-footnote`), alertas GitHub (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), bloques `diff` y **diagramas Mermaid** locales con carga diferida, `securityLevel: 'strict'`, alternancia código/diagrama, zoom y recuperación ante sintaxis inválida.
- **Paleta de comandos (`Ctrl+Shift+P` / `F1`):** Registro centralizado de comandos accesibles por teclado.
- **Comparación documental (`@codemirror/merge`):** Compara el documento actual contra su copia original importada, contra otro documento local o contra texto pegado temporalmente, con aplicación individual de cambios y restauración explícita.
- **Persistencia local y retención de 30 días:** Dexie.js sobre IndexedDB, autoguardado confirmado, detección de conflictos entre pestañas (`BroadcastChannel`), advertencia a <= 3 días y purga física.
- **PWA 100% offline y privacidad estricta:** `html: false`, bloqueo preventivo de imágenes externas, DOMPurify estricto, CSP, cero llamadas externas y Service Worker.

## Instalación y ejecución local

```bash
npm ci
npm start
```

- Aplicación principal: `http://localhost:4320`
- Playground local (solo desarrollo, datos sintéticos, sin IndexedDB): `http://localhost:4320/#/playground`

## Scripts disponibles

```bash
npm run typecheck   # Validación estricta de TypeScript
npm run test        # Pruebas unitarias e integración (Vitest + fake-indexeddb)
npm run build       # Build de producción con Angular Service Worker
npm run build:pages # Build con --base-href=/Markora/ para GitHub Pages
npm run test:e2e    # Pruebas End-to-End con Playwright
npm run verify      # typecheck + test + build
```

## Documentación

- [Arquitectura y flujo de datos](docs/architecture.md)
- [Seguridad, privacidad y limitaciones](docs/security-and-privacy.md)
- [Dependencias y licencias](docs/dependencies-and-licenses.md)
- [Decisiones de arquitectura (ADRs)](docs/adrs/README.md)
- [Arquetipos obligatorios](docs/archetypes/README.md)
- [Guía de contribución](docs/contributing.md)
- [Skill del proyecto](skills/markora-development/SKILL.md)
