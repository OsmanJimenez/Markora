# Validación de Android · Markora

Adaptación de un producto existente, no un rediseño ni una certificación de distribución. El alcance es un APK debug instalable, manteniendo la versión web, Markdown, persistencia y recursos de Markora.

## Procedimiento

1. Instalar con `npm ci`, ejecutar `npm run typecheck` y `npm test`.
2. Compilar la web con `npm run build:pages`; confirmar base `/Markora/`, manifest y ambos archivos del Service Worker.
3. Ejecutar `npm run android:sync`; confirmar base `/`, ausencia de Service Worker, recursos de Angular y Mermaid dentro de `android/app/src/main/assets/public`.
4. Con SDK 37.0 + Build Tools 36.0.0, JDK21 y Gradle Wrapper 9.8.2: `cd android && ./gradlew assembleDebug assembleDebugAndroidTest`.
5. Inspeccionar el APK con `aapt dump badging`, `aapt dump permissions` y `apksigner verify`. No debe solicitar Internet, permisos amplios de archivos, identificador publicitario ni permisos de notificación.
6. En un emulador disponible, ejecutar `bash scripts/android-emulator-smoke.sh` desde la raíz (depende de SDK, adb y KVM). Usa la WebView y el botón Atrás de Android; prueba creación, edición, persistencia, reapertura y el intent SAF de exportación interceptado/cancelado. Genera capturas de la aplicación real. El workflow informa explícitamente si la infraestructura previa a la instalación (KVM, imagen AOSP, AVD o arranque) no está disponible, sin declarar validación de dispositivo. Los fallos de instalación, instrumentación o captura de la aplicación quedan como fallos de CI. Usa AOSP API 35 con fallback 34 y límites de tiempo.

## Evidencia local (26 de diciembre de 2026)

- Typecheck: aprobado.
- Vitest: 41/41 (7 suites), incluye adaptadores Android de exportar/cancelar/error de guardado, portapapeles y print.
- Chromium 158: 5/5 pruebas E2E específicas de adjuntos y Mermaid aprobadas. Cubren las funciones web existentes: etiquetas de seis tipos de diagramas, raster PNG/JPEG/WebP, pegado, edición, deshacer, persistencia, exportación, reimportación, límite de tamaño, medios remotos bloqueados.
- Regresión web completa: 6 pruebas aprobadas, 1 omitida por requerir PWA de producción y 1 fallo conocido preexistente en la apertura del editor visual de tablas (`e2e/markora.spec.ts:74`, reproducido previamente sobre la base anterior). No se altera ese flujo fuera de la integración de portapapeles.
- Web Pages y build Android: aprobados; base y Service Worker separados. La prueba PWA offline de producción de esta adaptación no terminó: se agotó el tiempo de arranque del servidor durante la compilación concurrente. No se declara aprobada.
- Capturas en navegador: `marketing/screenshots/` contiene cuatro capturas del producto real con contenido sintético a 360×640 CSS y 1080×1920 px, en claro/oscuro (documento, editor, diagrama y libreta). No son capturas de Android nativo. Se pueden reproducir ejecutando un servidor estático sobre el build y `node scripts/capture-marketing.mjs`.
- APK debug y APK de instrumentación: compilados juntos con Gradle (assembleDebug + assembleDebugAndroidTest, BUILD SUCCESSFUL). El APK debug local fue inspeccionado mediante aapt y firma debug verificada por apksigner. v0.1.0/código 1, min SDK 26/target 37, 8.217.588 bytes; SHA-256 local `a2e45ec0fc68d76f7f682e3973890612add3e6fcfb717cc75cdacef0d62fb363`. Incluye recursos locales con base `/`, privacidad y sin ngsw-worker.js. Único permiso declarado: el permiso de receptor no exportado, de ámbito del paquete, creado por AndroidX.
- Primer check Android en GitHub Actions: el runner no incluía sdkmanager (exit 127, antes de las pruebas). Se añadió instalación explícita de command-line tools oficiales 19.0 con checksum publicado; el siguiente check debe validar el arranque de infraestructura. El check web de Pages anterior pasó completo. El siguiente intento compiló APK + instrumentación, inspeccionó permisos y publicó el artefacto, pero la ejecución con imagen Google APIs API 36 quedó sin progreso; se sustituyó por la configuración AOSP acotada. La imagen AOSP API 35 arrancó y aceptó las APKs, pero el runner de instrumentación faltaba en el APK de tests (ClassNotFoundException antes de iniciar la aplicación). Se añadió androidx.test:runner 1.7.0 como dependencia exclusiva de androidTest y una comprobación de clases DEX antes de arrancar el emulador. La siguiente ejecución instrumentada sí cargó la app y el espacio inicial, pero no alcanzó el editor tras el click JavaScript. En Chromium 123, anterior a la WebView AOSP 124, la creación de plantilla, IndexedDB y vista previa funcionaron tanto con click de interfaz como con click JavaScript. El smoke nativo ahora usa toques y teclas Android reales, conserva las mismas comprobaciones y captura evidencia/diagnóstico sintético si falla; la creación de documento presenta un error recuperable en caso de fallo local. No se declara una resolución definitiva hasta validar la ejecución Android.
- Android físico no disponible en este entorno. El entorno de compilación no tiene /dev/kvm. No debe inferirse de una compilación aprobada que la interacción nativa, teclado, todas las áreas seguras, selector real, persistencia tras matar el proceso o impresión hayan sido verificadas en dispositivo.

## Prueba manual requerida antes de publicar

- Recién instalado en Android 8.0+ y un Android reciente, abrir sin red. Verificar arranque, creación e importación .md/.txt desde el selector del sistema, editar texto con teclado software, cambiar orientación y comprobar que no haya elementos debajo de barras.
- En Editor escribir y usar Atrás: primero debe cerrarse el teclado, luego regresar a Lectura, después minimizar en la pantalla raíz. Abrir menú de preferencias, búsqueda, paleta, comparador y zoom Mermaid; Atrás debe cerrar la capa correspondiente antes de minimizar.
- Reabrir tras minimizar y terminar el proceso; tras la confirmación de guardado debe persistir el documento. Confirmar expiración, borrado y separación del almacenamiento del navegador.
- Exportar mediante SAF a una carpeta local, cancelar otra exportación y provocar un error con un proveedor sin acceso. Reimportar el archivo y comparar los bytes. Probar impresión con el diálogo Android, copia de Markdown y pegado de contenido/imagen si el teclado lo permite. Android puede ofrecer solo texto para copia rica.
- Claro/oscuro/sistema, contraste de barras, accesibilidad con TalkBack, resolución pequeña y tablet; revisar navegación, densidad táctil y diálogos.
- Generar capturas comerciales de Android en estado poblado y validar icono/feature graphic, política de privacidad publicada, ficha de datos, compatibilidad de target API y requisitos vigentes de Google Play.
- No se incluyeron firma de distribución, claves, publicación ni enlaces de tiendas. Las mejoras de UI existentes que requieren revisión comercial (controles originales, motion, pruebas de accesibilidad y tablet) permanecen fuera del alcance de esta adaptación.

## Privacidad y licencias

Dependencias nuevas fijadas: `@capacitor/core`, `@capacitor/android` y `@capacitor/cli` 9.2.1, `@capacitor/app` y `@capacitor/clipboard` 9.0.3, todas MIT según sus metadatos npm. El adaptador de archivos/impresión usa únicamente APIs Android SDK y no requiere permisos de almacenamiento. No se añade cuenta, telemetría ni SDK de anuncios. Los recursos de marca provienen del favicon original, la ilustración es propia y los datos de pruebas son sintéticos. Los derechos/licencias preexistentes de Markora no cambian.
