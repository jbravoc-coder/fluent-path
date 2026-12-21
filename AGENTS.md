# Contributor guidance

This repository contains the independent English-learning application. It has its own entry point, activity catalog, settings, dependencies, and storage. Home provides direct access to learning activities; legacy store, feed, and app-library URLs redirect to Home. Do not introduce dependencies on a neighboring checkout.

## Before making changes

1. Read `README.md` and, for Speed Reader, `MIGRATION_PLAN.md`.
2. Check Git status and preserve existing changes and user data.
3. Use Node.js 20.19+ or 22.12+, install with `npm ci`, and work from this root.

## Architecture and compatibility

- `src/App.tsx`, `src/screens/`, `src/features/workspace/`, and `src/miniapps/registry.tsx` provide navigation, the window manager, and React modules. Activities remain mounted while minimized; closing a window ends its current activity session. Speed Reader mounts directly in React without an iframe.
- `src/miniapps/speed-reader/` contains the reader, library, editor, settings, dictionary, audio, alignment, read-aloud, AI, and ZIP functionality.
- `src/miniapps/pomodoro/`, `src/miniapps/tasks/`, `src/miniapps/translator/`, and `src/miniapps/sentence-practice/` provide the shared timer, local practice tasks, translation, and sentence practice. The timer remains active across routes and windows; translation sends submitted text to an external provider.
- `src/features/backup/` handles export, validation, projection, and restore. Preserve compatibility with older backups. `src/features/services/` owns integration preferences and memory-only provider keys; never persist or back up keys.
- `public/miniapps/speed-reader/` contains catalogs, credits, media, and the alignment runtime. Do not remove resources still used by the PWA or workers.
- IndexedDB `EnglishLabSpeedReader`, its `readings` and `audio` stores, and the keys `englishLabReaderSettings`, `englishLabSpeedReaderReadings`, `englishLabReadAloudPrefs`, and `englishLabReadAloudHistory` are compatibility contracts. Preserve unknown fields, audio, and timings.
- Preserve `fluentpath.services.v1`, `fluentpath.pomodoro.v1` and `fluentpath.tasks.v1` when changing persistence or backup handling, including active sessions, completed-session history, and older records without newer fields. Do not overwrite unrelated legacy library entries during restore.

## Changes and verification

- The saved appearance theme applies to the entire workspace. Keep existing reader appearance settings and backup compatibility when changing shared colors.
- Do not destroy or reset data to resolve a migration. Check storage failures and backup operations when relevant.
- Clean up timers, workers, recordings, microphone tracks, and object URLs when cancelling or unmounting.
- External services and microphone capture require connectivity, permissions, or user-provided keys. Do not store or log provider keys; preserve warnings before sending data.
- Run `npm test` and `npm run build`. For interface changes, verify the affected flow in a browser and report simulated services or unavailable credentials and devices.
- This application and other applications must use different origins to isolate localStorage, IndexedDB, and service workers. Different paths on one origin do not isolate data.
- Do not publish secrets, user data, or project-specific deployment settings. Check the credits and licenses of each resource before modifying or redistributing it.
