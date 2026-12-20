# Guía para agentes: English Lab

Este repositorio contiene únicamente English Lab. Es una aplicación independiente de Mini Productividad: conserva su propio inicio, catálogo, configuración, dependencias y almacenamiento. No introduzcas dependencias de un checkout vecino.

## Antes de cambiar código

1. Lee `README.md` y, para Speed Reader, `MIGRATION_PLAN.md`.
2. Revisa el estado de Git y conserva los cambios y datos existentes.
3. Usa Node.js 20.19+ o 22.12+, instala con `npm ci` y trabaja desde esta raíz.

## Mapa y contratos

- `src/App.tsx`, `src/screens/` y `src/miniapps/registry.tsx`: navegación, host y módulos React. Speed Reader se monta directamente en React, sin iframe.
- `src/miniapps/speed-reader/`: vista, biblioteca, editor, ajustes, diccionario, audio, alineación, lectura en voz alta, IA y ZIP.
- `src/features/backup/`: exportación, validación, proyección y restauración. Mantén la compatibilidad de respaldos antiguos.
- `public/miniapps/speed-reader/`: catálogos, créditos, medios y runtime de alineación. No retires recursos que todavía utilicen la PWA o los workers.
- IndexedDB `EnglishLabSpeedReader`, almacenes `readings` y `audio`, y las claves `englishLabReaderSettings`, `englishLabSpeedReaderReadings`, `englishLabReadAloudPrefs` y `englishLabReadAloudHistory` forman parte del contrato de compatibilidad. Preserva campos desconocidos, audios y marcas.

## Cambios y verificación

- No destruyas ni reinicialices datos para resolver una migración. Comprueba fallos de almacenamiento y operaciones de respaldo cuando sean relevantes.
- Limpia timers, workers, grabaciones, pistas de micrófono y URLs de objetos al cancelar o desmontar componentes.
- Los servicios externos y la captura de micrófono requieren conexión, permisos o claves del usuario. No guardes ni registres claves de Groq/DeepSeek; conserva las advertencias antes de enviar datos.
- Ejecuta `npm test` y `npm run build`. Para cambios en la interfaz, verifica además el flujo afectado en un navegador; informa si se usaron simulaciones o faltaron credenciales/dispositivos.
- English Lab y Mini Productividad deben usar orígenes diferentes para aislar `localStorage`, IndexedDB y service workers. No asumas que rutas diferentes del mismo origen aíslan los datos.
- No publiques secretos, datos de usuarios ni configuraciones de despliegue específicas. Consulta los créditos y licencias de cada recurso antes de modificarlo o redistribuirlo.
