# Speed Reader React migration

Status: **implementation integrated and audited**, with the verification limits below. The application mounts `SpeedReader.tsx` through React without an iframe. The former HTML and JavaScript implementation was removed; its catalogs, audio, models, and alignment worker remain.

## Checklist

- [x] Inventory the original implementation, dependencies, settings, and storage.
- [x] Preserve the `EnglishLabSpeedReader` IndexedDB database, version 1 audio migration, metadata backup, and unknown fields; test reading, writing, deletion, storage failures, and backup recovery.
- [x] Preserve settings, themes, and fonts; apply the theme to the host bar. Reader appearance controls are available in central Settings and keep the existing saved preferences.
- [x] Implement scrolling and grouped reading, controls, pauses, progress, shortcuts, and focus; test in a browser and on a narrow screen.
- [x] Integrate selection and dictionary lookups; check definitions, attribution, Cambridge links, and device pronunciation.
- [x] Implement the library, editor, covers, syllable marking, and rich paste; check creation, editing, and reopening.
- [x] Implement AI controls with temporary keys, markup validation, and text generation; test with simulated responses.
- [x] Implement Simple Wikipedia, classics, Storybooks Canada, and VOA sources with metadata; check source selection and browser access.
- [x] Implement browser speech, Kokoro, preview, cancellation, and estimates; check real Kokoro generation and playback, including saving audio with a new reading.
- [x] Implement provider audio, local files, downloads, playback, and saving audio with a reading.
- [x] Implement audio matching, validation, synchronization, and local alignment; check synchronized highlighting and local speech alignment. Wait for pending timings before saving and retain audio when alignment fails.
- [x] Implement recording, transcription, and read-aloud assessment; check MediaRecorder and speech recognition with synthetic audio and confirm that the track is released.
- [x] Preserve single and full ZIP import/export, sharing, and error handling; test an older ZIP with audio and timings, browser export, and rejection of backups with missing audio.
- [x] Preserve reading and audio backup and restore, including read-aloud preferences and history; check restore and the library in a browser.
- [x] Register the React module and remove the iframe and former reader HTML and JavaScript.
- [x] Check navigation, independent entry points, builds, and tests for both applications.
- [x] Audit functional parity and document the limits of external-service and physical-microphone verification.

## Evidence and limits

Automated tests cover data migration, library operations, synchronization, ZIP files, simulated AI, content sources, read-aloud comparison, and backups. Browser checks covered a reading with audio and synchronization, generated speech, local alignment, the dictionary, an older ZIP, and restore. Recording used a real MediaRecorder fed synthetic audio; a physical microphone was not tested. AI and cloud speech requests used simulated responses rather than live provider keys, so they do not establish third-party availability. Physical-microphone and live-provider checks require suitable hardware and credentials.
