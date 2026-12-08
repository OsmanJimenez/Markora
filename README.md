# Markora

> **Tu espacio de trabajo Markdown 100 % local.** — Escribe, edita, audita, compara y exporta documentos Markdown con total privacidad directamente en el navegador.

[![Live App](https://img.shields.io/badge/Demo-GitHub%20Pages-F59E0B?logo=githubpages&logoColor=white)](https://osmanjimenez.github.io/Markora/)
[![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)](https://angular.dev/)
[![CodeMirror](https://img.shields.io/badge/Editor-CodeMirror%206-D30707)](https://codemirror.net/)
[![PWA](https://img.shields.io/badge/PWA-100%25%20Offline-5A0FC8?logo=pwa&logoColor=white)](ngsw-config.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](docs/dependencies-and-licenses.md)

**Markora** es un entorno profesional de escritura y revisión Markdown (*local-first*) diseñado para trabajar con reportes técnicos, *code reviews* y documentación sin backend, sin cuentas, sin telemetría y con costo de infraestructura **USD 0/mes**.

---

## Tabla de contenidos

- [Capacidades principales](#capacidades-principales)
- [Seguridad y privacidad](#seguridad-y-privacidad)
- [Stack tecnológico](#stack-tecnológico)
- [Inicio rápido](#inicio-rápido)
- [Scripts disponibles](#scripts-disponibles)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Documentación](#documentación)
- [Licencia y autor](#licencia-y-autor)

---

## Capacidades principales

### Edición y vista previa
- **CodeMirror 6 + Previsualización sincronizada:** vista dividida redimensionable, solo editor, solo lectura y **modo concentración** (`Esc` para salir), con sincronización de scroll por líneas y navegación bidireccional (doble clic en cualquier bloque renderizado para saltar al código fuente).
- **Acciones contextuales por bloque:** localiza, selecciona, copia como Markdown, duplica, reordena o elimina bloques directamente desde la vista previa (todas las operaciones son transacciones reversibles con `Ctrl+Z`).
- **Editor visual de tablas GFM:** edita encabezados, celdas, filas, columnas y alineación (`Izq / Cen / Der`), pega datos TSV desde hojas de cálculo y previsualiza el Markdown generado.
- **Paleta de comandos (`Ctrl+Shift+P` / `F1`):** acceso rápido por teclado a todas las acciones del workspace.

### Inteligencia estructural y formato local
- **Navegador estructural (H1–H6):** árbol interactivo con sección activa en vivo, búsqueda de encabezados, plegado de subsecciones, reordenamiento de secciones completas y ajuste de nivel (`H-` / `H+`).
- **Markdown Intelligence (local, sin IA):** diagnósticos en tiempo real con `@codemirror/lint` (`MD001`, `MD018`, `MD024`, `MD040`, `MD042`, `MD056`, `MK-FENCE`, `MK-SEC01`, `MD009`), correcciones rápidas en 1 clic y formateo bajo demanda con **Prettier Standalone** cargado de forma diferida.
- **Pegado inteligente local:** convierte HTML enriquecido del portapapeles (sanitizado primero con DOMPurify) a Markdown GFM con `Turndown`, transforma TSV a tablas y envuelve selecciones con URLs seguras.
- **Comparación documental (`@codemirror/merge`):** compara el documento actual contra su versión original importada, otro documento local o texto pegado temporalmente, con aplicación selectiva de cambios.

### Markdown avanzado y persistencia
- **Sintaxis enriquecida:** GFM completo, checklists interactivos, notas al pie (`markdown-it-footnote`), alertas GitHub (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), bloques `diff` y **diagramas Mermaid** locales con zoom y recuperación ante errores de sintaxis.
- **Persistencia IndexedDB con Dexie.js:** autoguardado confirmado, detección de conflictos entre pestañas mediante `BroadcastChannel` y política de retención local de 30 días con purga física.

---

## Seguridad y privacidad

- **100 % offline y sin servidor:** cero llamadas externas, Service Worker PWA y CSP estricta.
- **Renderizado seguro:** `markdown-it` con `html: false`, sanitización estricta con **DOMPurify**, bloqueo preventivo de imágenes externas y **Mermaid** en `securityLevel: 'strict'`.

---

## Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Framework & UI** | Angular 22, TypeScript 6, `@osmanjimenez/atralume`, Taiga UI 5 |
| **Editor & Diff** | CodeMirror 6 (`@codemirror/lang-markdown`, `lint`, `merge`, `search`) |
| **Renderizado & Formato** | `markdown-it`, `markdown-it-footnote`, `highlight.js`, `mermaid`, `dompurify`, `turndown`, `prettier` |
| **Persistencia & Offline** | Dexie.js (IndexedDB), `BroadcastChannel`, Angular Service Worker (PWA) |
| **Testing** | Vitest, `fake-indexeddb`, Playwright (E2E) |

---

## Inicio rápido

```bash
git clone https://github.com/OsmanJimenez/Markora.git
cd Markora
npm ci
npm start
```

- **Aplicación principal:** [http://localhost:4320](http://localhost:4320)
- **Playground local (datos sintéticos, sin IndexedDB):** `http://localhost:4320/#/playground`

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm start` | Servidor de desarrollo en `http://localhost:4320` |
| `npm run typecheck` | Validación estricta de TypeScript |
| `npm test` | Pruebas unitarias y de integración (`Vitest` + `fake-indexeddb`) |
| `npm run test:e2e` | Pruebas End-to-End con Playwright |
| `npm run build` | Compilación de producción con Angular Service Worker |
| `npm run build:pages` | Build estático con `--base-href=/Markora/` para GitHub Pages |
| `npm run verify` | Puerta completa de calidad (`typecheck` + `test` + `build`) |

---

## Estructura del proyecto

```text
Markora/
├── src/                    # Aplicación Angular 22, editor CodeMirror, servicios y vista previa
├── public/                 # Activos estáticos y manifiesto PWA
├── e2e/                    # Pruebas End-to-End con Playwright
├── docs/                   # Arquitectura, seguridad, ADRs, arquetipos y guías
├── ngsw-config.json        # Configuración del Service Worker
└── .github/workflows/      # Despliegue automatizado a GitHub Pages
```

---

## Documentación

- [Arquitectura y flujo de datos](docs/architecture.md)
- [Seguridad, privacidad y limitaciones](docs/security-and-privacy.md)
- [Dependencias y licencias](docs/dependencies-and-licenses.md)
- [Decisiones de arquitectura (ADRs)](docs/adrs/README.md)
- [Arquetipos obligatorios](docs/archetypes/README.md)
- [Guía de contribución](docs/contributing.md)

---

## Licencia y autor

Distribuido bajo licencia **MIT**.

**Osman Armando Jimenez Cortes**  
[Portafolio](https://osmanjimenez.com/) · [GitHub](https://github.com/OsmanJimenez)
