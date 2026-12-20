# Migración de Speed Reader a React

Estado: **implementación integrada y auditoría realizada**, con los límites de verificación indicados abajo. La ruta de English Lab monta `SpeedReader.tsx` mediante React y no contiene iframe. Se retiraron el HTML y el JavaScript heredados de Speed Reader; se conservan sus catálogos, audios, modelos y worker de alineación.

## Checklist

- [x] Inventariar implementación original, dependencias, ajustes y almacenamiento.
- [x] Conservar IndexedDB `EnglishLabSpeedReader`, migración de audio v1, respaldo auxiliar y campos desconocidos; probar lectura, escritura y eliminación, incluidos fallos de almacenamiento y recuperación del respaldo.
- [x] Conservar ajustes, temas y fuentes; aplicar el tema a la barra del host.
- [x] Implementar lector React con desplazamiento, grupos, controles, pausas, progreso, atajos y concentración; probar en navegador y pantalla estrecha.
- [x] Integrar selección y diccionario; comprobar definiciones, atribución, Cambridge y pronunciación con voz del dispositivo.
- [x] Implementar biblioteca, editor, carátulas, marcado de sílabas y pegado enriquecido; comprobar creación, edición y reapertura.
- [x] Implementar servicios y controles de IA con claves temporales, validación de marcado y generación de texto; probar con respuestas simuladas.
- [x] Implementar fuentes Simple Wikipedia, clásicos, Storybooks Canada y VOA, con metadatos; comprobar Wikipedia, clásicos y VOA en navegador y la selección curada en pruebas.
- [x] Implementar voz del navegador, Kokoro, vista previa, cancelación y estimación; comprobar generación y reproducción reales de Kokoro y el guardado de audio desde una lectura nueva.
- [x] Implementar audio de Groq, archivos locales, descarga, reproductor y guardado con lectura.
- [x] Implementar Match audio, validación, sincronización y alineación local; comprobar resaltado sincronizado y alineación Whisper real; esperar las marcas pendientes al guardar y conservar el audio si la alineación falla.
- [x] Implementar grabación, transcripción y evaluación de lectura; comprobar MediaRecorder y Whisper con audio sintético y confirmar liberación de la pista.
- [x] Conservar importación/exportación ZIP individual y completa, compartir y manejo de errores; probar ZIP antiguo con audio y marcas, exportación en navegador y rechazo de respaldos con audio faltante.
- [x] Conservar respaldo y restauración de lecturas y audios, y añadir preferencias e historial de lectura en voz alta; comprobar restauración y biblioteca en navegador.
- [x] Registrar el módulo React y retirar el iframe y archivos HTML/JS heredados de Speed Reader.
- [x] Comprobar navegación, inicios independientes y compilaciones/pruebas de English Lab y Mini Productividad.
- [x] Realizar auditoría final de paridad y documentar los límites de las comprobaciones de servicios externos y micrófono físico.

## Evidencia y límites

Las pruebas automatizadas cubren migración de datos, biblioteca, sincronización, ZIP, IA simulada, fuentes, comparación de lectura y respaldo. En navegador se comprobó una lectura VOA con audio, su sincronización, una lectura generada con Kokoro, alineación Whisper, diccionario, ZIP heredado y restauración. La captura utilizó `MediaRecorder` real alimentado por audio sintético: no se comprobó un micrófono físico. Las llamadas a proveedores de IA y Groq TTS con claves reales no se ejecutaron; sus solicitudes y respuestas se probaron con simulaciones, que no demuestran disponibilidad de terceros. Una prueba con micrófono físico y credenciales reales requiere acceso del usuario.
