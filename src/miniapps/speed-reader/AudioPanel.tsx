import { useServiceKeys } from '../../features/services/store'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { alignAudio, generateKokoro } from './audio'
import { generateGroqAudio } from './cloud'
import { plainPassage, type ReaderSettings } from './reader-model'
import type { WordTiming } from './timings'

export type AudioData = { blob: Blob; passage: string; duration: number; timings: WordTiming[] }
type Props = { quickRequest: number; backgroundAligning: boolean; onCancelBackground: () => void; passage: string; settings: ReaderSettings; onSettings: (settings: ReaderSettings) => void; audio: AudioData | null; audioUrl: string | null; audioRef: RefObject<HTMLAudioElement | null>; onAudio: (audio: AudioData | null) => void; onSave: () => Promise<void>; onAligned: (audio: AudioData) => Promise<void>; status: string; onStatus: (status: string) => void }
export function AudioPanel({ quickRequest, backgroundAligning, onCancelBackground, passage, settings, onSettings, audio, audioUrl, audioRef, onAudio, onSave, onAligned, status, onStatus }: Props) {
  const cloudKey = useServiceKeys(state => state.keys.groq)
  const setCloudKey = (value: string) => useServiceKeys.getState().setKey('groq', value)
  const [alignmentStatus, setAlignmentStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [secondsPerWord, setSecondsPerWord] = useState<number | null>(null)
  const lastQuickRequest = useRef(0)
  const job = useRef<{ cancel: () => void } | null>(null)
  const preview = useRef<HTMLAudioElement | null>(null)
  const previewUrl = useRef<string | null>(null)
  const runId = useRef(0)
  const abort = useRef<AbortController | null>(null)
  const passageRef = useRef(passage); passageRef.current = passage
  const cancel = () => {
    runId.current++; job.current?.cancel(); job.current = null; abort.current?.abort(); abort.current = null
    window.speechSynthesis?.cancel(); preview.current?.pause(); preview.current = null
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = null; setBusy(false)
  }
  useEffect(() => { cancel() }, [passage])
  useEffect(() => () => {
    runId.current++; job.current?.cancel(); abort.current?.abort(); window.speechSynthesis?.cancel(); preview.current?.pause()
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
  }, [])
  const doAlignment = async (data: AudioData, run: number) => {
    if (!data.passage.trim()) { setAlignmentStatus('Add a passage before aligning audio.'); return }
    const alignment = alignAudio(data.blob, data.passage, data.duration, setAlignmentStatus); job.current = alignment
    try {
      const timings = await alignment.promise
      if (run !== runId.current || passageRef.current !== data.passage) return
      const aligned = { ...data, timings }; onAudio(aligned)
      let saved = true
      if (timings.length) { try { await onAligned(aligned) } catch { saved = false } }
      setAlignmentStatus(timings.length ? `Approximate word timing ready: ${timings.length} words matched locally.${saved ? '' : ' Could not save the timestamps; save the reading again.'}` : 'No words could be matched. Check that the recording matches the text.')
    } catch (error) { if (run === runId.current && !(error instanceof DOMException && error.name === 'AbortError')) setAlignmentStatus(`Could not align audio: ${error instanceof Error ? error.message : String(error)}`) }
    finally { if (run === runId.current) { job.current = null; setBusy(false) } }
  }
  const loadAudio = async (blob: Blob) => {
    if (!passage.trim()) { setAlignmentStatus('Add or open a reading first.'); return }
    cancel(); onCancelBackground(); const run = runId.current; const data = { blob, passage, duration: 0, timings: [] }
    onAudio(data); setBusy(true); onStatus('Audio loaded · preparing alignment.'); await doAlignment(data, run)
  }
  const speak = async (isPreview: boolean) => {
    const text = isPreview ? 'Hello. This is a preview of the English voice.' : plainPassage(passage)
    if (!text.trim()) { onStatus('Add a passage first.'); return }
    cancel(); onCancelBackground(); const run = runId.current
    if (settings.voiceEngine === 'browser') {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { onStatus('Browser voice is unavailable.'); return }
      const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'en-US'; utterance.onstart = () => onStatus('Speaking…'); utterance.onend = () => onStatus('Finished.'); utterance.onerror = () => onStatus('The browser could not speak this passage.'); speechSynthesis.speak(utterance); return
    }
    if (settings.voiceEngine !== 'kokoro') return
    setBusy(true); onStatus('Preparing Kokoro…')
    const started = performance.now()
    const synthesis = generateKokoro(text, settings.kokoroVoice, message => { if (run === runId.current) onStatus(message) }); job.current = synthesis
    try {
      const result = await synthesis.promise
      if (run !== runId.current || (!isPreview && passageRef.current !== passage)) return
      if (isPreview) {
        previewUrl.current = URL.createObjectURL(result.blob); preview.current = new Audio(previewUrl.current)
        preview.current.onended = () => { onStatus('Preview finished.'); if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); previewUrl.current = null; preview.current = null }
        await preview.current.play(); onStatus('Playing preview…')
      } else { const count = plainPassage(passage).trim().split(/\s+/).filter(Boolean).length; if (count) setSecondsPerWord((performance.now() - started) / 1000 / count); onAudio({ ...result, passage }); onStatus(result.timings.length ? 'Audio ready · approximate word sync.' : 'Audio ready · word timing unavailable.') }
    } catch (error) { if (run === runId.current && !(error instanceof DOMException && error.name === 'AbortError')) onStatus(`Audio error: ${error instanceof Error ? error.message : String(error)}`) }
    finally { if (run === runId.current) { job.current = null; setBusy(false) } }
  }
  useEffect(() => { if (quickRequest && quickRequest !== lastQuickRequest.current) { lastQuickRequest.current = quickRequest; void speak(false) } }, [quickRequest])
  const cloud = async () => {
    cancel(); onCancelBackground(); const run = runId.current, controller = new AbortController(); abort.current = controller; setBusy(true); onStatus('Generating cloud audio…')
    try {
      const blob = await generateGroqAudio(passage, cloudKey, controller.signal)
      if (run !== runId.current || passageRef.current !== passage) return
      const data = { blob, passage, duration: 0, timings: [] }; onAudio(data); onStatus(`Cloud audio ready (${Math.round(blob.size / 1024)} KB).`); await doAlignment(data, run)
    } catch (error) { if (run === runId.current && !(error instanceof DOMException && error.name === 'AbortError')) onStatus(`Cloud audio error: ${error instanceof Error ? error.message : String(error)}`) }
    finally { if (run === runId.current) { abort.current = null; setBusy(false) } }
  }
  return <section className="sr-audio-panel" aria-label="Audio">
    <label>Voice<select value={settings.voiceEngine} onChange={event => onSettings({ ...settings, voiceEngine: event.target.value })}><option value="off">Silent</option><option value="browser">Browser voice</option><option value="kokoro">Kokoro · can be saved</option></select></label>
    {settings.voiceEngine === 'kokoro' && <label>Kokoro voice<select value={settings.kokoroVoice} onChange={event => onSettings({ ...settings, kokoroVoice: event.target.value })}><option value="af_heart">American English · Heart</option><option value="af_bella">American English · Bella</option><option value="am_michael">American English · Michael</option><option value="bf_emma">British English · Emma</option></select></label>}
    {settings.voiceEngine === 'kokoro' ? <p>Kokoro runs on this device after the initial model download. A device with around 4 GB RAM and 1 GB free is a practical starting point; speed varies.</p> : <p>{settings.voiceEngine === 'browser' ? 'Uses a voice available on this device.' : 'Choose a voice, or add an audio file below.'}</p>}{secondsPerWord && passage.trim() && <p>Estimated generation time based on this device: about {Math.max(1, Math.ceil(secondsPerWord * plainPassage(passage).trim().split(/\s+/).length / 60))} min.</p>}
    {settings.voiceEngine !== 'off' && <div className="sr-button-row"><button type="button" disabled={busy} onClick={() => void speak(false)}>{settings.voiceEngine === 'browser' ? 'Speak passage' : 'Generate audio'}</button><button type="button" disabled={busy} onClick={() => void speak(true)}>Preview voice</button></div>}
    <button type="button" onClick={() => { cancel(); onCancelBackground(); audioRef.current?.pause(); onStatus('Audio stopped.') }}>Stop</button>
    <details><summary>Cloud voice (Groq) · optional</summary><label>Groq API key<input type="password" autoComplete="off" value={cloudKey} onChange={event => setCloudKey(event.target.value)} /></label><p>Your key and passage are sent to Groq when generating audio. The key is not saved.</p><button type="button" disabled={busy} onClick={() => void cloud()}>Generate cloud audio</button></details>
    <label>Use an audio file<input type="file" accept="audio/*" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void loadAudio(file) }} /></label><p>The file is processed on this device. The free English alignment model is downloaded on first use; word timing is approximate.</p>
    {audio && <><button type="button" disabled={busy || backgroundAligning} onClick={() => { cancel(); const run = runId.current; setBusy(true); void doAlignment(audio, run) }}>Align audio</button><button type="button" disabled={busy || backgroundAligning} onClick={() => void onSave().catch(error => onStatus(`Could not save audio: ${error.message}`))}>Save audio and timing with reading</button>{audioUrl && <a href={audioUrl} download="reading-audio">Download audio</a>}</>}
    <p role="status">{alignmentStatus}</p><p role="status">{status}</p>
  </section>
}
