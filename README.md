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
- **Pegado inteligente local:** convierte HTML enriquecido del portapapeles (sanitizado primero con DOMPurify) a Markdown GFM con `Turndown`, transforma TSV a tablas, envuelve selecciones con URLs seguras, reconoce código Mermaid multilinea pegado en una línea vacía e inserta imágenes locales del portapapeles.
- **Comparación documental (`@codemirror/merge`):** compara el documento actual contra su versión original importada, otro documento local o texto pegado temporalmente, con aplicación selectiva de cambios.

### Markdown avanzado y persistencia
- **Sintaxis enriquecida:** GFM completo, checklists interactivos, notas al pie (`markdown-it-footnote`), alertas GitHub (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), bloques `diff` y **diagramas Mermaid** locales con zoom y recuperación ante errores de sintaxis.
- **Persistencia IndexedDB con Dexie.js:** autoguardado confirmado, detección de conflictos entre pestañas mediante `BroadcastChannel` y política de retención local de 30 días con purga física.

### Imágenes locales y diagramas

- Copia una captura o imagen al portapapeles y pégala dentro del editor. Markora admite PNG, JPEG y WebP estático cuando el navegador entrega el archivo raster. Usa texto seleccionado como descripción alternativa, o edítala en el Markdown.
- Las imágenes se almacenan dentro del Markdown en IndexedDB, con el mismo autoguardado, deshacer/rehacer, exportación y retención de 30 días del documento. No se crea una copia en la nube ni se almacenan archivos separados. El Markdown exportado incluye los datos de la imagen; puede reimportarse en Markora sin conexión y sin adjuntos adicionales. Otros lectores Markdown pueden bloquear data URI por su propia política.
- Para mantener documentos portables y la edición ágil, cada imagen admite hasta 1,2 MB (1.200.000 bytes), 4096 px por lado y 16 megapíxeles. Al pegar imágenes se aplica el límite de 2 MiB del documento exportable, incluida la codificación Base64. Si se excede, no se modifica el documento; reduce el tamaño o divide el contenido. No se reduce ni recomprime una imagen sin aviso; se conservan los bytes y metadatos originales.
- Las imágenes requeridas por URL/remotas, SVG, HTML activo y las imágenes pegadas únicamente como HTML se bloquean; copia los píxeles o exporta el diagrama como PNG. El pegado de archivos depende de lo que el portapapeles del navegador/OS exponga.
- Mermaid se renderiza con etiquetas SVG sin HTML, conserva el código fuente y admite pegado de sintaxis reconocible sin fence en una línea vacía. También funciona el bloque estándar cercado con lenguaje `mermaid`. Se bloquean configuraciones YAML, recursos externos y directivas que puedan alterar la política estricta. El motor Mermaid carga bajo demanda; para usarlo offline por primera vez deberá haberse cargado previamente en la PWA conectada.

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

**Osman Jimenez**  
[Portafolio](https://osmanjimenez.com/) · [GitHub](https://github.com/OsmanJimenez)

### Prueba PWA sin conexión

Para verificar el Service Worker de producción y recuperar un documento con raster y Mermaid sin red (requiere Python 3 y Chromium instalado por Playwright):

```bash
MARKORA_PRODUCTION_E2E=1 npm run test:e2e -- e2e/offline-attachments.spec.ts
```

En un entorno con Chromium ya instalado se puede indicar `MARKORA_CHROMIUM_PATH` con su ruta ejecutable.

## Aplicación Android (Capacitor)

Markora conserva su versión web/PWA y añade una aplicación Android instalable sin servidor. El código fuente, almacenamiento Dexie, retención de 30 días y recursos visuales son los mismos. La aplicación compila los recursos en el APK con base `/` y sin service worker: no usa una URL remota ni el caché de la PWA para arrancar. La compilación web existente, incluido GitHub Pages, sigue siendo independiente.

### Compilar un APK de pruebas

Requisitos: Node.js 24, **JDK 21** (con javac), Android SDK Platform 37.0, Build Tools 36.0.0 y licencias del SDK aceptadas. El Gradle Wrapper queda versionado. Configura `JAVA_HOME` y `ANDROID_HOME` con tus instalaciones locales.

```bash
npm ci
npm run typecheck
npm test
npm run android:apk
# android/app/build/outputs/apk/debug/app-debug.apk
```

El workflow **Android APK** valida y genera un artefacto debug en PR y ejecución manual; no despliega ni firma una versión de distribución. La firma debug del SDK es solo para instalar y probar. Para una futura AAB, `npm run android:aab` prepara el artefacto sin configurar claves de publicación; la firma de distribución debe realizarse separadamente con credenciales privadas, nunca en Git.

### Comportamiento móvil

- El WebView usa IndexedDB propio, separado del almacenamiento web del navegador. Exporta/importa Markdown para mover documentos; no hay migración automática entre orígenes.
- El selector Android abre archivos locales y el botón Descargar usa el selector de guardado nativo (SAF), sin permiso de almacenamiento amplio. El usuario elige explícitamente el destino; cancelar no modifica el documento.
- El portapapeles explícito usa el adaptador nativo. La copia rica en Android degrada a texto plano; el pegado de imágenes depende del soporte real de ClipboardEvent del WebView/teclado.
- Android Atrás intenta cerrar capas del workspace antes de volver de Editor a Lectura y minimizar; se solicita guardar borradores antes de minimizar y al pasar a segundo plano. La pérdida de proceso abrupta aún depende del autoguardado existente.
- Los colores de barras del sistema se sincronizan con el tema y el WebView usa los insets de Capacitor y ajuste de teclado del sistema.
- No se declara acceso a Internet ni permisos de almacenamiento amplio. Las copias automáticas de Android están deshabilitadas. Los datos y exportaciones no tienen cifrado adicional de Markora.
- Política individual: [privacidad](public/privacy.html). Materiales y descripción comercial: [marketing/play-store/listing.md](marketing/play-store/listing.md). Plan y evidencia de pruebas: [docs/ANDROID-TESTING.md](docs/ANDROID-TESTING.md).

No se sustituye el producto web ni se afirma que el APK esté publicado en Google Play.

El enlace público directo del APK se proporcionará únicamente cuando exista una versión de descarga aprobada y verificable. Por ahora el workflow conserva el APK debug como artefacto de pruebas de GitHub Actions.

### Descarga Android temporal (prerelease debug)

La vista pública de [prelanzamientos de Markora](https://github.com/OsmanJimenez/Markora/releases) contiene las descargas que hayan sido publicadas por CI. La primera descarga prevista es el tag [android-debug-0.1.0-preview.1](https://github.com/OsmanJimenez/Markora/releases/tag/android-debug-0.1.0-preview.1), con el APK `markora-0.1.0-debug.apk` y su archivo `.sha256`. Los enlaces estarán activos únicamente después de que el flujo de validación y publicación termine correctamente: [APK debug (descarga directa)](https://github.com/OsmanJimenez/Markora/releases/download/android-debug-0.1.0-preview.1/markora-0.1.0-debug.apk) · [SHA-256](https://github.com/OsmanJimenez/Markora/releases/download/android-debug-0.1.0-preview.1/markora-0.1.0-debug.apk.sha256).

Es una versión **debug temporal para pruebas**, no una versión de producción ni de Google Play. La firma debug puede cambiar entre compilaciones; una mejora futura podría requerir desinstalar antes de instalar otra versión. **Exporta tus documentos antes de desinstalar**: los datos locales de la app se eliminan al desinstalar. Verifica el SHA-256 adjunto y utiliza solamente los archivos de los prelanzamientos de este repositorio.

El propietario activa una nueva descarga haciendo un cambio explícito en `android/debug-release.json` en main a través de un PR. El workflow crea la publicación como prerelease solo después de aprobar la compilación y las validaciones, sin sobrescribir tags o releases existentes. No se incorporan APKs al código fuente ni claves de distribución.
