# Preparación de declaraciones de Seguridad de los datos · Markora Android

Borrador técnico para que el propietario revise el formulario de Play Console; no es una declaración enviada ni aprobada por Google. Debe corroborarse con la versión firmada que finalmente se distribuya, permisos finales y política pública.

- **Datos recopilados por Markora fuera del dispositivo:** ninguno en el diseño Android actual. El APK no declara INTERNET ni incluye un backend propio, cuentas, telemetría ni SDK publicitario.
- **Datos compartidos por Markora con terceros:** ninguno de forma automática. Los documentos pueden incluir información personal elegida por el usuario; se mantienen en IndexedDB local. El usuario puede copiar información al portapapeles, elegir un proveedor de archivos al exportar e invocar una impresora con el diálogo Android. Si el usuario elige un proveedor cloud o externo, la información pasa a ese proveedor por decisión explícita; no es un envío de Markora a un servidor propio.
- **Seguridad:** no se cifra el contenido por separado en la aplicación; el almacenamiento del sistema y la protección de archivos dependen de Android y del usuario. No hay datos enviados a un servidor de Markora cuyo cifrado en tránsito se pueda declarar. No declarar cifrado extremo a extremo ni certificaciones de auditoría.
- **Eliminación:** eliminar en la libreta, borrar datos de la aplicación o desinstalar. La retención de documentos es 30 días desde su creación, sin renovación por edición. Las copias exportadas quedan bajo control del usuario y no se borran automáticamente.
- **Permisos:** el APK debug local inspeccionado solo declara el permiso AndroidX del receptor no exportado, de ámbito de la aplicación. No declara permisos de almacenamiento amplio, localización, notificaciones, publicidad ni Internet. Android desactiva backups automáticos en el manifiesto.
- **Política de privacidad:** `public/privacy.html`; no publicar la ficha hasta verificar una URL pública permanente y que el comportamiento del APK de distribución coincida con la política.
- **Publicidad:** no activa. Un cambio futuro requiere revisión de datos, permisos y privacidad antes de habilitarse.

No se ha realizado el envío al formulario de Play Console ni una evaluación de dispositivo físico. El alojamiento de la antigua versión web se describe separadamente en la política; la aplicación Android no importa ni sincroniza documentos de ese sitio.
