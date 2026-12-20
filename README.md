# FluentPath

FluentPath is an independent web application for practicing English. It includes Speed Reader and Dictation, a library, a home screen, and a profile with backup and restore. Speed Reader is implemented in React and runs without an iframe. The app can be installed as a progressive web app.

## Getting started

Requirements: Node.js 20.19+ or 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Guest access works without configuring authentication. To enable Supabase authentication, copy `.env.example` to `.env` and provide your project URL and public key. Never use a service-role key in the browser.

```sh
npm test          # Automated tests
npm run build     # Type-check and build for production
npm run preview   # Preview the production build
```

## Features

- **Speed Reader:** read by word, group, or scrolling text; adjust speed, font, and theme; look up words; manage readings; play and synchronize audio; align words with audio; practice reading aloud; and import, export, or back up content.
- **Dictation:** listen to English sentences, transcribe them, and compare your answers.
- **Library and profile:** manage content, preferences, and backups. Account sign-in is optional.

## Architecture

```mermaid
flowchart TD
  Browser[Browser / PWA] --> Router[React Router]
  Router --> Screens[Home, library, profile]
  Router --> Host[Application host]
  Host --> Registry[React application registry]
  Registry --> Reader[Speed Reader]
  Registry --> Dictation[Dictation]
  Screens --> State[Zustand and localStorage]
  Reader --> Data[IndexedDB and localStorage]
  Reader --> Audio[Browser audio, speech and alignment workers]
  Reader --> Services[Dictionary, content sources and optional AI services]
  Screens --> Backup[Backup and restore]
  Backup --> Data
```

```mermaid
flowchart LR
  Editor[Editor and library] --> Service[Reading service]
  Service --> Readings[(IndexedDB readings)]
  Service --> Audio[(IndexedDB audio)]
  Service --> Fallback[(Local metadata backup)]
  Audio --> Player[Audio player]
  Worker[Local alignment worker] --> Timings[Word timings]
  Player --> Timings
  Readings --> Transfer[ZIP and profile backup]
  Audio --> Transfer
```

## Project structure

```text
fluent-path/
├── src/                                # React application
│   ├── App.tsx                         # Routes and startup selection
│   ├── screens/                        # Home, catalog, library, profile, and host
│   ├── components/                     # Shared navigation and interface components
│   ├── state/                          # Session and library state
│   ├── data/                           # Application catalog and categories
│   ├── features/backup/                # Profile backup validation and restore
│   └── miniapps/
│       ├── registry.tsx                # React application registry
│       ├── dictation/                  # Listening and transcription exercise
│       ├── speed-reader/               # Reader interface and services
│       │   ├── SpeedReader.tsx          # Reader orchestration
│       │   ├── ReadingLibrary.tsx      # Reading library and editor
│       │   ├── AudioPanel.tsx          # Audio controls
│       │   ├── ReadAloud.tsx           # Recording and feedback
│       │   ├── database.ts             # IndexedDB access
│       │   ├── reading-service.ts      # Reading and audio persistence
│       │   ├── timings.ts              # Audio timing and synchronization
│       │   ├── transfer.ts             # Reading ZIP import and export
│       │   └── kokoro.worker.js        # Local speech generation worker
│       ├── calculators/                # Legacy backup compatibility
│       └── cartera/                    # Legacy backup compatibility
├── public/miniapps/speed-reader/
│   ├── data/                           # Reading catalogs and credits
│   ├── media/                          # Audio and covers
│   └── vendor/alignment/               # Alignment worker and dependencies
├── scripts/                            # Tests and content preparation tools
├── index.html                          # Browser entry point
├── package.json                        # Scripts and dependencies
├── vite.config.ts                      # Build and PWA configuration
├── AGENTS.md                           # Contributor guidance
└── MIGRATION_PLAN.md                   # Reader migration and verification notes
```

## Data and privacy

The reader stores readings and audio in the `EnglishLabSpeedReader` IndexedDB database. Settings and supporting metadata use localStorage. Profile backups include readings, audio, preferences, and dictation data; they do not include account sessions or API keys. Existing storage names are retained for compatibility.

Dictionary lookups and remote content require a connection. Speech and recognition models may need to be downloaded on first use. Optional external AI services receive the content submitted to them; their keys are entered when needed. Microphone recording requires browser permission.

Deploy this application on a separate origin from other applications if their browser storage and service workers must remain independent. Separate paths on the same origin do not provide this isolation.

## Main dependencies

| Dependency | Purpose |
| --- | --- |
| React, React DOM, React Router | Interface and navigation |
| Zustand | Application state |
| TypeScript, Vite, vite-plugin-pwa | Development, builds and PWA support |
| Supabase JS | Optional authentication |
| JSZip | Import and export |
| Kokoro and the alignment runtime | Speech synthesis and approximate word timings |
| Lucide React | Icons |

See `package.json` and `package-lock.json` for the full dependency list. Content credits and third-party licenses are included alongside their respective assets and dependencies.

## Verification and deployment

Automated tests cover storage compatibility, reader services, timing, backup, imports, and simulated provider responses. The reader, audio synchronization, alignment, dictionary, and backup flows have also been checked in a browser. Microphone recording was tested using synthetic audio; external AI providers were tested with simulated responses, not live credentials.

Production hosting must serve the application for React Router routes and preserve static paths under `/miniapps/`. No deployment target is configured in this repository.

The repository includes materials and dependencies under their own terms. Review their licenses before redistribution.
