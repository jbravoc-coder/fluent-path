# FluentPath

FluentPath is an independent web application for practicing English. It includes Speed Reader, Dictation, a shared practice timer, practice tasks, a translator, and sentence practice, along with a reading library and settings with backup and restore. Speed Reader is implemented in React and runs without an iframe. The app can be installed as a progressive web app.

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

- **Backgrounds:** choose an illustrated SVG landscape or reading light, a color background, or your own uploaded image. Background choices are saved on this device and included in backups.
- **Desktop workspace:** open multiple activities as movable, resizable windows; minimize, maximize, and restore them from Activities. The title bar can be moved with arrow keys, and the resize handle also supports arrow keys. On narrow screens, new windows open maximized. Window layout and unsaved exercise drafts last for the current page session; closing a window ends that activity.
- **Speed Reader:** starts with “In today’s rapidly changing world,” including audio and word timing. Choose any saved reading as the default from its actions menu; the selection is stored with your preferences and included in backups. Read by word, group, or scrolling text; adjust speed and reading mode; choose the theme, font, and default text size in Settings; look up words; manage readings; play and synchronize audio; align words with audio; practice reading aloud; and import, export, or back up content.
- **Dictation:** listen to English sentences, transcribe them, and compare your answers.
- **Practice Timer:** connect a focus session to a task, run short and long breaks, adjust lengths and the long-break interval, and see completed sessions and daily practice minutes. A floating control remains available across activities. Optional sound and browser notifications alert you while the app is open; the timer resumes from its saved deadline when reopened.
- **Practice Tasks:** create, edit, complete, and delete personal English-learning goals stored on this device. Estimate focus sessions and see how many were completed for each task. A weekly overview shows completed focus sessions by day; tasks are not assigned to specific dates.
- **Sentence Practice:** write an English sentence with the same meaning as a Spanish prompt, then compare it with examples using the button or Ctrl/Command + Enter. Spanish pronunciation uses a device voice when available. Practice runs locally; other correct translations are possible.
- **English Translator:** translate short Spanish passages into English using MyMemory. Requests are limited to 500 UTF-8 bytes.
- **Reading library and settings:** manage readings, preferences, and backups. Account sign-in is optional.

## Organization and integrations

The workspace header stays available across screens with the clock, activities, tasks, timer, and settings. Home groups the core learning activities under **Practice** and the translator and task list under **Tools**. The practice timer remains available across activities. Settings contains the shared workspace appearance, reading font and size, account, backup and restore, and the **Services & Integrations** screen.

Services & Integrations selects the existing reader AI provider and model, accepts provider keys for the current open app session, and controls Free Dictionary lookups and MyMemory translations. Both external lookups are enabled by default for existing users and can be disabled; disabling one stops its requests. The screen also describes speech, optional online reading sources, and account sign-in. Speech modes and reading sources remain selectable in their activities. The optional Cambridge link opens a separate website.

AI keys are kept in memory only, shared by the reader's AI and relevant Groq speech features during the current page session, and cleared on reload or with **Clear session keys**. They are never written to browser storage or backups. AI, cloud speech, dictionary lookups, and translation send the relevant text, selected word, or recording to their providers only when those actions are used; provider availability, terms, privacy practices, and possible charges are outside the app's control. The provider status reports whether a key has been entered, not whether it has been validated.

Service preferences are saved locally and included in backups. Older backups without these preferences remain compatible. Speed Reader settings, recordings, tasks, and timer data keep their existing storage formats.

```mermaid
flowchart TD
  Home --> Practice[Practice: reader, dictation, sentence practice]
  Home --> Tools[Tools: translator and tasks]
  Timer[Shared practice timer] --> Practice
  Timer --> Tools
  Settings --> Services[Services and integrations]
  Services --> AI[AI providers: session keys]
  Services --> Dictionary[Dictionary lookup preference]
  Services --> Translation[Translation preference]
  Settings --> Backup[Backup and restore]
```

## Visual system

Base interface colors, typeface stacks, activity accents, and Home background presets are defined in `src/styles/tokens.css`; selectable theme palettes are defined alongside the reader appearance settings. The shell maps palette values to roles such as `--surface`, `--ink`, and `--accent`; activity styles consume those tokens or their own named practice and timer roles. The saved appearance theme supplies workspace surfaces, text, borders, and controls as well as reader colors. The reading font and text size remain reader-specific. Hex-named palette tokens preserve less common existing shades and can be given semantic names when their roles are consolidated.

```mermaid
flowchart TD
  Tokens[Shared palette and typeface tokens] --> Shell[Shell: surfaces, text and controls]
  Tokens --> Activities[Dictation, tasks and translator]
  Tokens --> Timer[Timer: focus and break colors]
  Tokens --> Defaults[Reader default colors and fonts]
  ReaderSettings[Settings: saved reader appearance] --> Reader[Reader]
  Defaults --> Reader
  Reader --> Workspace[Shared workspace appearance]
  TimerState[Focus / short break / long break] --> Timer
```

The timer uses navy and blue cards to distinguish session phases; the same white text is used on each. Their base color contrast ratios are approximately 12.23:1, 8.75:1, and 8.43:1, respectively. Automated checks cover both the solid backgrounds and the translucent timer panel, plus text and control boundaries for every reader theme. Home displays the selected background around an opaque themed dashboard so its text remains legible. Appearance controls are in Settings, and the selected palette applies across the workspace and activities. The reader uses the same palette with its separately selected reading font. Preferences use the existing reader settings record, and individual readings may retain their own text size. Uploaded Home backgrounds are user data, not fixed palette values. Browser and system fallback fonts may differ by device.

## Architecture

```mermaid
flowchart TD
  Browser[Browser / PWA] --> Router[React Router]
  Router --> Screens[Home and settings]
  Router --> Workspace[Desktop workspace and window manager]
  Workspace --> Registry[React application registry]
  Registry --> Reader[Speed Reader]
  Registry --> Dictation[Dictation]
  Registry --> Timer[Practice timer]
  Registry --> Tasks[Practice tasks]
  Registry --> Translator[English translator]
  Registry --> Sentences[Sentence practice]
  Timer --> State
  Tasks --> State
  Translator --> TranslationService[MyMemory translation service]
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
│   ├── screens/                        # Home, settings, sign-in, and activity host
│   ├── components/                     # Shared navigation and interface components
│   ├── state/                          # Session and library state
│   ├── data/                           # Application catalog and categories
│   ├── features/backup/                # Backup, restore, and legacy compatibility
│   └── miniapps/
│       ├── registry.tsx                # React application registry
│       ├── dictation/                  # Listening and transcription exercise
│       ├── pomodoro/                   # Shared focus timer and settings
│       ├── tasks/                      # Local practice task list
│       ├── translator/                 # Spanish-to-English translation
│       ├── practice/                   # Shared practice interface styles
│       └── speed-reader/               # Reader interface and services
│           ├── SpeedReader.tsx          # Reader orchestration
│           ├── ReadingLibrary.tsx      # Reading library and editor
│           ├── AudioPanel.tsx          # Audio controls
│           ├── ReadAloud.tsx           # Recording and feedback
│           ├── database.ts             # IndexedDB access
│           ├── reading-service.ts      # Reading and audio persistence
│           ├── timings.ts              # Audio timing and synchronization
│           ├── transfer.ts             # Reading ZIP import and export
│           └── kokoro.worker.js        # Local speech generation worker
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

The reader stores readings and audio in the `EnglishLabSpeedReader` IndexedDB database. Settings, tasks, the practice timer, and supporting metadata use localStorage. Profile backups include readings, audio, preferences, dictation data, tasks, timer settings, and completed session history; they do not include account sessions or API keys. Existing storage names are retained for compatibility.

Older combined backups can still be imported. FluentPath extracts its own data and ignores unrelated sections; it does not write those sections to the device. When a shared older library already exists locally, entries outside FluentPath are preserved during restore.

Dictionary lookups, remote content, and translation require a connection. The translator sends the submitted text to MyMemory; avoid sending private information. Speech and recognition models may need to be downloaded on first use. Optional external AI services receive the content submitted to them; their keys are entered when needed. Microphone recording requires browser permission.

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
