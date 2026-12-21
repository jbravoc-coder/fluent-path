import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, SlidersHorizontal, Headphones, X } from 'lucide-react'
import { ReaderStage, type ReaderControl } from './ReaderStage'
import { ReadAloud, type ReadAloudControl } from './ReadAloud'
import { ReadingLibrary } from './ReadingLibrary'
import { SettingsPanel, themeStyle, THEMES } from './SettingsPanel'
import { AudioPanel, type AudioData } from './AudioPanel'
import { alignAudio, generateKokoro } from './audio'
import { getReadingAudio, saveReading, upsertReadingBackup } from './library'
import { sameSpokenText, loadSettings, saveReaderAppearance, saveSettings, settingsForReading, tokenize, type ReaderSettings } from './reader-model'
import { markStress, selectedService } from './ai'
import { providerFamily, useServiceKeys } from '../../features/services/store'
import { buildArchive, downloadArchive, importArchive, shareArchive } from './transfer'
import { validateWordTimings, type WordTiming } from './timings'
import { bundledTimings, getAvailableReading, persistMatchingTimings, saveDraft, type ReadingRecord } from './reading-service'
import type { FoundReading } from './sources'
import defaultReading from './default-reading.json'
import './reader.css'

type Panel = 'readings' | 'display' | 'audio'
export default function SpeedReader() {
  const [settings, setSettings] = useState<ReaderSettings>(loadSettings)
  const startupReadingId = useRef(settings.defaultReadingId)
  const [passage, setPassage] = useState(defaultReading.passage)
  const [passageRevision, setPassageRevision] = useState(0)
  const [current, setCurrent] = useState<ReadingRecord | undefined>()
  const [audio, setAudio] = useState<AudioData | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [transferStatus, setTransferStatus] = useState('')
  const family = providerFamily(settings.aiProvider)
  const apiKey = useServiceKeys(state => state.keys[family])
  const setServiceKey = useServiceKeys(state => state.setKey)
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState<Panel>('readings')
  const [libraryRevision, setLibraryRevision] = useState(0)
  const [recording, setRecording] = useState(false)
  const [muted, setMuted] = useState(false)
  const readerControl = useRef<ReaderControl | null>(null)
  const librarySave = useRef<(() => Promise<boolean>) | null>(null)
  const libraryEditing = useRef(false)
  const readAloudControl = useRef<ReadAloudControl | null>(null)
  const [quickRequest, setQuickRequest] = useState(0)
  const [backgroundAligning, setBackgroundAligning] = useState(false)
  const [stressBusy, setStressBusy] = useState(false)
  const [stressStatus, setStressStatus] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const stressController = useRef<AbortController | null>(null)
  const preparation = useRef<{ cancel: () => void } | null>(null)
  const backgroundAlignment = useRef<{ cancel: () => void; promise: Promise<WordTiming[]> } | null>(null)
  const cancelBackground = useCallback(() => { backgroundAlignment.current?.cancel(); backgroundAlignment.current = null; setBackgroundAligning(false) }, [])
  const loadSequence = useRef(0)
  const defaultAudioRequest = useRef<AbortController | null>(null)
  useEffect(() => {
    const refresh = () => setSettings(loadSettings())
    const onStorage = (event: StorageEvent) => { if (event.key === 'englishLabReaderSettings' || event.key === null) refresh() }
    window.addEventListener('appearance:changed', refresh)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener('appearance:changed', refresh); window.removeEventListener('storage', onStorage) }
  }, [])
  useEffect(() => { try { saveSettings(settings) } catch { /* Settings remain usable for this session. */ } }, [settings])
  useEffect(() => {
    const theme = THEMES.find(item => item.id === settings.theme) || THEMES[0]
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const before = meta?.content
    if (meta) meta.content = theme.bg
    window.dispatchEvent(new CustomEvent('reader:theme', { detail: { color: theme.bg, dark: theme.dark } }))
    return () => { if (meta && before !== undefined) meta.content = before; window.dispatchEvent(new CustomEvent('reader:theme', { detail: null })) }
  }, [settings.theme])
  useEffect(() => { setAudio(previous => previous && !sameSpokenText(previous.passage, passage) ? null : previous) }, [passage])
  useEffect(() => {
    if (!audio?.blob) { setAudioUrl(null); return }
    const url = URL.createObjectURL(audio.blob); setAudioUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [audio?.blob])
  useEffect(() => () => { loadSequence.current++; defaultAudioRequest.current?.abort(); stressController.current?.abort(); preparation.current?.cancel(); backgroundAlignment.current?.cancel(); audioRef.current?.pause(); window.speechSynthesis?.cancel() }, [])
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])
  const show = (target: Panel) => { if (target === 'readings') setLibraryRevision(value => value + 1); setPanel(target); setOpen(true) }
  const loadAudio = useCallback(async (item?: ReadingRecord) => {
    const request = ++loadSequence.current
    defaultAudioRequest.current?.abort()
    cancelBackground()
    setAudio(null); setStatus('')
    if (!item) return
    let saved = await getReadingAudio(item.id).catch(() => undefined)
    if (!saved?.blob && item.sourceInfo?.audio && /^(?:\/miniapps\/speed-reader\/media\/storybooks\/\d{4}\.mp3|https:\/\/storybookscanada\.globalstorybooks\.net\/audio\/)/.test(item.sourceInfo.audio)) {
      try {
        const id = /storybookscanada\.globalstorybooks\.net\/audio\/en\/(\d{4})\//.exec(item.sourceInfo.audio)?.[1]
        const response = await fetch(id ? `/miniapps/speed-reader/media/storybooks/${id}.mp3` : item.sourceInfo.audio)
        if (response.ok) saved = { id: item.id, blob: await response.blob() }
      } catch { /* The reading can still be opened without its source recording. */ }
    }
    if (request !== loadSequence.current) return
    if (saved?.blob) {
      const duration = Number(item.audioDurationSeconds) || 0
      const marks = Array.isArray(saved.timings) && saved.timings.length ? saved.timings : await bundledTimings(item, saved.blob)
      if (request !== loadSequence.current) return
      const savedBlob = saved.blob
      const timings = validateWordTimings(marks, duration, tokenize(item.passage).length)
      setAudio({ blob: savedBlob, passage: item.passage, duration, timings })
      setStatus('Saved audio ready in Audio.')
      if (!timings.length) {
        const alignment = alignAudio(savedBlob, item.passage, duration, message => { if (request === loadSequence.current) setStatus(message) })
        backgroundAlignment.current = alignment; setBackgroundAligning(true)
        void alignment.promise.then(async result => {
          if (request !== loadSequence.current) return
          setAudio(previous => previous?.blob === savedBlob ? { ...previous, timings: result } : previous)
          setStatus(result.length ? `Approximate word timing ready: ${result.length} words matched locally.` : 'No words could be matched. Check that the recording matches the text.')
          if (result.length) await persistMatchingTimings(item.id, item.passage, savedBlob, result)
        }).catch(error => { if (request === loadSequence.current && !(error instanceof DOMException && error.name === 'AbortError')) setStatus(`Could not align audio: ${error instanceof Error ? error.message : String(error)}`) }).finally(() => { if (backgroundAlignment.current === alignment) { backgroundAlignment.current = null; setBackgroundAligning(false) } })
      }
    }
  }, [cancelBackground])
  const loadDefaultReading = useCallback(() => {
    const request = ++loadSequence.current
    defaultAudioRequest.current?.abort()
    cancelBackground()
    const controller = new AbortController()
    defaultAudioRequest.current = controller
    setCurrent(undefined); setPassage(defaultReading.passage); setPassageRevision(value => value + 1); setAudio(null); setStatus('')
    void fetch('/miniapps/speed-reader/media/default/continuous-learning.wav', { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('The default audio is unavailable.')
      return response.blob()
    }).then(blob => {
      if (request !== loadSequence.current || controller.signal.aborted) return
      const timings = validateWordTimings(defaultReading.timings, defaultReading.duration, tokenize(defaultReading.passage).length)
      setAudio({ blob, passage: defaultReading.passage, duration: defaultReading.duration, timings })
      setStatus('Default audio ready in Audio.')
    }).catch(error => {
      if (!controller.signal.aborted && request === loadSequence.current) setStatus(error instanceof Error ? error.message : 'The default audio is unavailable.')
    }).finally(() => { if (defaultAudioRequest.current === controller) defaultAudioRequest.current = null })
  }, [cancelBackground])
  useEffect(() => {
    const id = startupReadingId.current
    if (!id) { loadDefaultReading(); return }
    let active = true
    const sequence = loadSequence.current
    void getAvailableReading(id).then(item => {
      if (!active || sequence !== loadSequence.current) return
      if (!item) { loadDefaultReading(); return }
      setCurrent(item); setPassage(item.passage); setPassageRevision(value => value + 1); void loadAudio(item)
    }).catch(() => { if (active && sequence === loadSequence.current) loadDefaultReading() })
    return () => { active = false }
  }, [loadAudio, loadDefaultReading])
  const openReading = useCallback((item: ReadingRecord) => {
    setCurrent(item); setPassage(item.passage); setPassageRevision(value => value + 1); setSettings(currentSettings => settingsForReading(currentSettings, item.settings)); setOpen(false); void loadAudio(item)
  }, [loadAudio])
  const editStart = useCallback((item?: ReadingRecord, text = '') => { setCurrent(item); setPassage(item?.passage || text); if (item) setSettings(currentSettings => settingsForReading(currentSettings, item.settings)); void loadAudio(item) }, [loadAudio])
  const curatedAudio = useCallback((item: FoundReading, blob: Blob) => {
    const request = ++loadSequence.current; cancelBackground()
    const timings = validateWordTimings(item.timings, 0, tokenize(item.passage).length)
    setAudio({ blob, passage: item.passage, duration: 0, timings })
    setStatus('Original recording ready in Audio.')
    if (!timings.length) {
      const job = alignAudio(blob, item.passage, 0, message => { if (request === loadSequence.current) setStatus(message) }); backgroundAlignment.current = job; setBackgroundAligning(true)
      void job.promise.then(result => { if (request === loadSequence.current) { setAudio(previous => previous?.blob === blob ? { ...previous, timings: result } : previous); setStatus(result.length ? `Approximate word timing ready: ${result.length} words matched locally.` : 'No words could be matched.') } }).catch(error => { if (request === loadSequence.current && !(error instanceof DOMException && error.name === 'AbortError')) setStatus(`Could not align audio: ${error instanceof Error ? error.message : String(error)}`) }).finally(() => { if (backgroundAlignment.current === job) { backgroundAlignment.current = null; setBackgroundAligning(false) } })
    }
  }, [cancelBackground])
  const saveAudio = async () => {
    if (!audio) throw new Error('Add text and audio before saving.')
    if (!current || !sameSpokenText(audio.passage, current.passage)) {
      if (libraryEditing.current) {
        if (!librarySave.current || !await librarySave.current()) throw new Error('Could not save this reading. Check the editor for details.')
      } else {
        const saved = await saveDraft({ title: '', passage: audio.passage, cover: null, sourceInfo: null, settings, includeAudio: true, audioBlob: audio.blob, audioPassage: audio.passage, audioMarks: audio.timings, audioDurationSeconds: audio.duration })
        setCurrent(saved); setLibraryRevision(value => value + 1)
      }
      setStatus('Audio and timing saved with the reading.'); return
    }
    const record = { ...current, hasAudio: true, audioDurationSeconds: audio.duration, audioBlob: audio.blob, audioMarks: audio.timings, updatedAt: Date.now() }
    await saveReading(record); try { upsertReadingBackup(record) } catch { /* The IndexedDB copy was saved. */ }
    setCurrent(record); setLibraryRevision(value => value + 1); setStatus('Audio and timing saved with the reading.')
  }
  const exportReadings = async (id?: string, share = false) => {
    setTransferStatus('Packaging…')
    try { const archive = await buildArchive(id); const shared = share ? await shareArchive(archive) : (downloadArchive(archive), false); setTransferStatus(shared ? 'Shared.' : `Downloaded ${archive.name}.`) }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setTransferStatus(`Could not export: ${error instanceof Error ? error.message : String(error)}`) }
  }
  const applyStress = async (draft: string, update: (text: string) => void) => {
    const controller = new AbortController(); stressController.current?.abort(); stressController.current = controller
    const timer = setTimeout(() => controller.abort(), 90000); setStressBusy(true)
    try {
      const result = await markStress(draft, settings.aiProvider, apiKey, controller.signal, setStressStatus)
      if (controller.signal.aborted) return
      update(result.passage); setStressStatus(result.unresolved ? `Stress marks ready · ${result.unresolved} words left unmarked.` : 'Stress marks ready.')
    } catch (error) { if (!controller.signal.aborted) setStressStatus(`Could not apply stress marks: ${error instanceof Error ? error.message : String(error)}`); else setStressStatus('Stress marking stopped.') }
    finally { clearTimeout(timer); if (stressController.current === controller) stressController.current = null; setStressBusy(false) }
  }
  const prepareSave = async (draft: string, includeStress: boolean, includeAudio: boolean, existing: ReadingRecord | undefined, report: (value: string) => void): Promise<{ passage: string; audio: AudioData | null; generated: boolean }> => {
    if (!draft.trim()) throw new Error('Paste or type a text before saving.')
    let marked = draft
    if (includeStress && !/\*\*(.+?)\*\*/s.test(marked)) {
      const abort = new AbortController(); stressController.current = abort; const timer = setTimeout(() => abort.abort(), 90000)
      try { marked = (await markStress(marked, settings.aiProvider, apiKey, abort.signal, report)).passage }
      finally { clearTimeout(timer); if (stressController.current === abort) stressController.current = null }
    }
    let selectedAudio = includeAudio && audio && sameSpokenText(audio.passage, marked) ? audio : null
    const pendingAlignment = backgroundAlignment.current
    if (selectedAudio && pendingAlignment) {
      report('Waiting for word timing…')
      try {
        const timings = await pendingAlignment.promise
        selectedAudio = { ...selectedAudio, timings }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') throw error
        report('Word timing could not be prepared; the audio will be saved without it.')
      }
    }
    if (includeAudio && !selectedAudio && existing?.hasAudio && sameSpokenText(existing.passage, marked)) {
      const saved = await getReadingAudio(existing.id).catch(() => undefined)
      if (saved?.blob) selectedAudio = { blob: saved.blob, passage: marked, duration: Number(existing.audioDurationSeconds) || 0, timings: validateWordTimings(saved.timings, Number(existing.audioDurationSeconds) || 0, tokenize(marked).length) }
    }
    let generated = false
    if (includeAudio && !selectedAudio) {
      report('Generating audio…'); generated = true
      const job = generateKokoro(marked, settings.kokoroVoice, report); preparation.current = job
      try { const result = await job.promise; selectedAudio = { ...result, passage: marked }; setAudio(selectedAudio); setSettings(value => ({ ...value, voiceEngine: 'kokoro' })) }
      finally { if (preparation.current === job) preparation.current = null }
    }
    return { passage: marked, audio: selectedAudio, generated }
  }
  const tools = (draft: string, update: (text: string) => void) => <details className="sr-ai-tools"><summary>Stress and audio tools</summary><button type="button" disabled={stressBusy} onClick={() => void applyStress(draft, update)}>✨ Mark stress with AI</button>{stressBusy && <button type="button" onClick={() => stressController.current?.abort()}>Cancel</button>}<button type="button" onClick={() => { setPassage(draft); setSettings(value => value.voiceEngine === 'off' ? { ...value, voiceEngine: 'kokoro' } : value); setQuickRequest(value => value + 1); show('audio') }}>🔊 Make audio</button><p role="status">{stressStatus}</p><details open><summary>AI settings</summary><label>Provider<select value={settings.aiProvider} onChange={event => setSettings({ ...settings, aiProvider: event.target.value })}><option value="groq">Groq</option><option value="deepseek">DeepSeek Flash</option><option value="deepseek-v4-pro">DeepSeek V4 Pro</option></select></label><label>{selectedService(settings.aiProvider).providerName} API key<input type="password" autoComplete="off" value={apiKey} onChange={event => setServiceKey(family, event.target.value)} /></label><p>This session key is shared with Services & Integrations and is never saved. When you use AI, the key and passage are sent to the selected provider.</p><details><summary>Copyable prompt</summary><p>Act as an English pronunciation and lexical stress annotator. Mark exactly one primary stressed syllable in each multisyllabic word using Markdown **. Leave monosyllabic words unmarked, preserve all original characters and paragraph breaks, and return only the annotated passage.</p></details></details></details>
  return <div className="speed-reader-app" style={themeStyle(settings)}>
    <ReaderStage passage={passage} resetToken={passageRevision} settings={settings} audioUrl={audioUrl} audioDuration={audio?.duration || 0} audioTimings={audio?.timings || []} onOpenLibrary={() => show('readings')} onOpenSettings={() => show('display')} onOpenAudio={() => show('audio')} onMatchAudio={value => setSettings(currentSettings => ({ ...currentSettings, matchAudioLength: value }))} onAudioError={setStatus} audioRef={audioRef} readerControl={readerControl} recording={recording} muted={muted} onReadAloud={() => recording ? readAloudControl.current?.stop() : readAloudControl.current?.open()} />
    <ReadAloud control={readAloudControl} reader={readerControl} passage={passage} title={current?.title || ''} speed={Number(settings.speed)} provider={settings.aiProvider} apiKey={apiKey} onRecording={setRecording} onMute={value => { setMuted(value); if (audioRef.current) audioRef.current.muted = value; if (value) window.speechSynthesis?.cancel() }} />
    <dialog ref={dialogRef} className="sr-dialog" aria-labelledby="sr-tools-title" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
      <header className="sr-dialog-header"><div><h2 id="sr-tools-title">Reading tools</h2><p>Manage your readings and playback.</p></div><button className="sr-dialog-close" type="button" onClick={() => setOpen(false)} aria-label="Close reading tools"><X size={19} aria-hidden="true" /></button></header>
      <nav className="sr-tool-tabs" role="tablist" aria-label="Reading tools" onKeyDown={event => {
        const tabs = ['readings', 'display', 'audio'] as const
        const index = tabs.indexOf(panel)
        const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1
        if (next < 0) return
        event.preventDefault(); setPanel(tabs[next]); document.getElementById(`sr-tab-${tabs[next]}`)?.focus()
      }}>{(['readings', 'display', 'audio'] as const).map(name => { const Icon = name === 'readings' ? BookOpen : name === 'display' ? SlidersHorizontal : Headphones; return <button key={name} id={`sr-tab-${name}`} type="button" role="tab" aria-selected={panel === name} aria-controls={`sr-panel-${name}`} tabIndex={panel === name ? 0 : -1} onClick={() => setPanel(name)}><Icon size={16} aria-hidden="true" /><span>{name === 'readings' ? 'Readings' : name === 'display' ? 'Reading' : 'Audio'}</span></button> })}</nav>
      <div id="sr-panel-readings" role="tabpanel" aria-labelledby="sr-tab-readings" tabIndex={0} hidden={panel !== 'readings'}><ReadingLibrary key={libraryRevision} defaultReadingId={settings.defaultReadingId} onSetDefault={id => { try { saveReaderAppearance({ defaultReadingId: id }); setSettings(value => ({ ...value, defaultReadingId: id })); setTransferStatus(id ? 'Default reading saved.' : 'Built-in default restored.') } catch { setTransferStatus('Could not save the default reading. Check browser storage.') } }} saveRef={librarySave} editingRef={libraryEditing} onSavedWithoutClosing={item => { setCurrent(item); setPassage(item.passage) }} settings={settings} apiKey={apiKey} onEditStart={editStart} onCuratedAudio={curatedAudio} onCancelPrepare={() => { stressController.current?.abort(); preparation.current?.cancel(); cancelBackground() }} onPrepareSave={prepareSave} onRead={openReading} onSample={() => { loadDefaultReading(); setOpen(false) }} onImport={() => importRef.current?.click()} onExport={id => void exportReadings(id)} onShare={id => void exportReadings(id, true)} onEditTools={tools} /><p role="status">{transferStatus}</p><input ref={importRef} type="file" hidden accept=".zip,application/zip" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; setTransferStatus('Importing…'); void importArchive(file).then(result => { setTransferStatus(`Imported ${result.ids.length} reading(s).${result.missing ? ' Some do not include audio or stress marks.' : ''}`); setLibraryRevision(value => value + 1) }).catch(error => setTransferStatus(`Could not import: ${error.message}`)) }} /></div>
      <div id="sr-panel-display" role="tabpanel" aria-labelledby="sr-tab-display" tabIndex={0} hidden={panel !== 'display'}><SettingsPanel settings={settings} onChange={setSettings} audioDuration={audio?.duration || 0} wordCount={tokenize(passage).length} /></div>
      <div id="sr-panel-audio" role="tabpanel" aria-labelledby="sr-tab-audio" tabIndex={0} hidden={panel !== 'audio'}><AudioPanel quickRequest={quickRequest} backgroundAligning={backgroundAligning} onCancelBackground={cancelBackground} passage={passage} settings={settings} onSettings={setSettings} audio={audio} audioUrl={audioUrl} audioRef={audioRef} onAudio={next => setAudio(previous => next && previous?.blob === next.blob && !next.duration ? { ...next, duration: previous.duration } : next)} onSave={saveAudio} onAligned={async aligned => { if (current) await persistMatchingTimings(current.id, aligned.passage, aligned.blob, aligned.timings) }} status={status} onStatus={setStatus} /><audio ref={audioRef} controls preload="metadata" hidden={!audioUrl} src={audioUrl || undefined} onLoadedMetadata={event => { const duration = event.currentTarget.duration; if (Number.isFinite(duration) && duration > 0) setAudio(value => value && value.blob === audio?.blob ? { ...value, duration, timings: validateWordTimings(value.timings, duration, tokenize(value.passage).length) } : value) }} /></div>
    </dialog>
  </div>
}
