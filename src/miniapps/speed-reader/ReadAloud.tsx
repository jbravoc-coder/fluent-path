import { useServiceKeys } from '../../features/services/store'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { compare, type ReadAloudReport, type TranscribedWord } from './read-aloud-model'
import { selectedService } from './ai'
import { transcribeGroq } from './cloud'
import { plainPassage } from './reader-model'
import type { ReaderControl } from './ReaderStage'

const PREFS_KEY = 'englishLabReadAloudPrefs', HISTORY_KEY = 'englishLabReadAloudHistory'
type Prefs = { engine?: 'local' | 'groq'; lang?: string; [key: string]: unknown }
type History = { at: number; title: string; accuracy: number; wpm: number; words: number; engine: string }
type Feedback = { summary?: string; strengths?: string[]; issues?: { word?: string; heard?: string; tip?: string }[]; fluency?: string; practice?: string[] }
export type ReadAloudControl = { open: () => void; stop: () => void }
type Props = { control: RefObject<ReadAloudControl | null>; reader: RefObject<ReaderControl | null>; passage: string; title: string; speed: number; provider: string; apiKey: string; onRecording: (recording: boolean) => void; onMute: (muted: boolean) => void }
function preferences(): Prefs { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {} } catch { return {} } }
function history(): History[] { try { const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(value) ? value : [] } catch { return [] } }
function passageReport(passage: string, report: ReadAloudReport): ReactNode[] {
  let last = 0
  const pieces: ReactNode[] = []
  report.orig.forEach((token, index) => {
    pieces.push(passage.slice(last, token.start)); last = token.end
    const inserted = report.insertedBefore.get(index), pause = report.pauseBefore.get(index), status = report.status[index]
    if (inserted) pieces.push(<span className="ra-ins" title="Extra words you said" key={`i${index}`}>[{inserted.join(' ')}]</span>)
    if (pause) pieces.push(<span className="ra-pause" title={`Pause of ${pause.toFixed(1)} s`} key={`p${index}`}>⏸</span>)
    pieces.push(<span className={status === 'sub' ? 'ra-sub' : status === 'omit' ? 'ra-omit' : status === 'out' ? 'ra-out' : undefined} title={status === 'sub' ? `Heard: ${report.saidAs[index]}` : status === 'omit' ? 'Not heard' : undefined} key={`w${index}`}>{token.text}</span>)
    if (status === 'sub') pieces.push(<span className="ra-said" key={`s${index}`}>{report.saidAs[index]}</span>)
  })
  pieces.push(passage.slice(last)); return pieces
}
async function samplesFromBlob(blob: Blob): Promise<Float32Array> {
  if (!window.AudioContext || !window.OfflineAudioContext) throw new Error('Audio processing is unavailable in this browser')
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000)
    const source = offline.createBufferSource(); source.buffer = decoded; source.connect(offline.destination); source.start()
    return (await offline.startRendering()).getChannelData(0).slice()
  } finally { await context.close().catch(() => {}) }
}

export function ReadAloud({ control, reader, passage, title, speed, provider, apiKey, onRecording, onMute }: Props) {
  const [prefs, setPrefs] = useState<Prefs>(preferences)
  const groqKey = useServiceKeys(state => state.keys.groq)
  const setGroqKey = (value: string) => useServiceKeys.getState().setKey('groq', value)
  const [opened, setOpened] = useState(false)
  const [recording, setRecording] = useState(false)
  const [view, setView] = useState<'setup' | 'result'>('setup')
  const [status, setStatus] = useState('')
  const [recorded, setRecorded] = useState<Blob | null>(null)
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null)
  const [report, setReport] = useState<ReadAloudReport | null>(null)
  const [historyItems, setHistoryItems] = useState<History[]>(history)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | string | null>(null)
  const [feedbackStatus, setFeedbackStatus] = useState('')
  const dialog = useRef<HTMLDialogElement>(null), recorder = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), chunks = useRef<Blob[]>([])
  const worker = useRef<Worker | null>(null), controller = useRef<AbortController | null>(null), mounted = useRef(true), fraction = useRef(0), snapshot = useRef(''), finishTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [analysisPassage, setAnalysisPassage] = useState('')
  useEffect(() => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* Optional preferences. */ } }, [prefs])
  useEffect(() => { const element = dialog.current; if (!element) return; if (opened && !element.open) element.showModal(); else if (!opened && element.open) element.close() }, [opened])
  useEffect(() => { if (!recorded) { setRecordedUrl(null); return }; const url = URL.createObjectURL(recorded); setRecordedUrl(url); return () => URL.revokeObjectURL(url) }, [recorded])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(finishTimer.current); controller.current?.abort(); worker.current?.terminate(); if (recorder.current?.state !== 'inactive') recorder.current?.stop(); stream.current?.getTracks().forEach(track => track.stop()); reader.current?.pause() } }, [reader])
  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => { if (reader.current?.isFinished() && !finishTimer.current) finishTimer.current = setTimeout(stop, 2500) }, 500)
    return () => clearInterval(timer)
  })
  const stop = () => {
    const active = recorder.current
    if (!active) return
    clearTimeout(finishTimer.current); finishTimer.current = undefined; reader.current?.pause(); stream.current?.getTracks().forEach(track => track.stop()); stream.current = null
    setRecording(false); onRecording(false); onMute(false)
    if (active.state !== 'inactive') active.stop()
  }
  control.current = { open: () => { setView('setup'); setStatus(passage.trim() ? '' : 'Open or add a reading first.'); if (!groqKey && provider === 'groq' && apiKey) setGroqKey(apiKey); setOpened(true) }, stop }
  const start = async () => {
    if (!passage.trim()) { setStatus('Open or add a reading first.'); return }
    if (prefs.engine === 'groq' && !groqKey.trim()) { setStatus('Enter your Groq API key, or choose On this device.'); return }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setStatus('This browser cannot record audio.'); return }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      if (!mounted.current) { media.getTracks().forEach(track => track.stop()); return }
      stream.current = media
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(value => MediaRecorder.isTypeSupported?.(value))
      const active = new MediaRecorder(media, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined)
      recorder.current = active; chunks.current = []; snapshot.current = plainPassage(passage); fraction.current = reader.current?.isFinished() ? 0 : reader.current?.progress() || 0
      active.ondataavailable = event => { if (event.data?.size) chunks.current.push(event.data) }
      active.onstop = () => { const blob = new Blob(chunks.current, { type: active.mimeType || chunks.current[0]?.type || 'audio/webm' }); recorder.current = null; stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; if (!mounted.current) return; setRecorded(blob); setAnalysisPassage(snapshot.current); setReport(null); setFeedback(null); setView('result'); setOpened(true); if (blob.size) void analyze(blob, snapshot.current, fraction.current); else setStatus('No audio was recorded. Check the microphone and try again.') }
      active.start(1000); setOpened(false); onMute(true); setRecording(true); onRecording(true); reader.current?.play()
    } catch (error) { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; recorder.current = null; setStatus(error instanceof Error && error.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow the microphone for this site and try again.' : `Could not open the microphone: ${error instanceof Error ? error.message : String(error)}`) }
  }
  const analyze = async (blob: Blob, text: string, startFraction: number) => {
    setBusy(true); setReport(null); controller.current?.abort(); const abort = new AbortController(); controller.current = abort
    try {
      let words: TranscribedWord[]
      if (prefs.engine === 'groq') { setStatus('Sending your recording to Groq Whisper…'); words = await transcribeGroq(blob, groqKey, abort.signal) }
      else {
        setStatus('Preparing your recording…'); const samples = await samplesFromBlob(blob)
        if (abort.signal.aborted) return
        words = await new Promise<TranscribedWord[]>((resolve, reject) => {
          const local = new Worker('/miniapps/speed-reader/vendor/alignment/worker.js?v=2', { type: 'module' }); worker.current = local
          abort.signal.addEventListener('abort', () => { local.terminate(); reject(new DOMException('Stopped', 'AbortError')) }, { once: true })
          local.onmessage = ({ data }) => { if (data.type === 'progress') { setStatus(data.message); return }; local.terminate(); worker.current = null; if (data.type === 'error') reject(new Error(data.message)); else resolve((data.chunks || []).map((chunk: { text: string; timestamp: [number, number] }) => ({ word: chunk.text, start: chunk.timestamp?.[0], end: chunk.timestamp?.[1] }))) }
          local.onerror = event => { local.terminate(); worker.current = null; reject(new Error(event.message || 'The local speech model could not start')) }
          local.postMessage({ mode: 'transcribe', samples }, [samples.buffer])
        })
      }
      if (abort.signal.aborted) return
      const result = compare(text, words, startFraction)
      if (!result) { setStatus('No speech was detected. Check the microphone and read a little louder.'); return }
      if (!result.matched) { setStatus('What you said did not match this passage. Make sure you read the passage on screen.'); return }
      setReport(result); setStatus(`${Math.floor(result.duration / 60)}:${String(Math.floor(result.duration % 60)).padStart(2, '0')} of reading analysed.`)
      const entry: History = { at: Date.now(), title: title || text.trim().split(/\s+/).slice(0, 5).join(' '), accuracy: result.accuracy, wpm: result.wpm, words: result.attempted, engine: prefs.engine === 'groq' ? 'groq' : 'local' }
      const next = [entry, ...history()].slice(0, 30); setHistoryItems(next); try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch { /* History is optional. */ }
    } catch (error) { if (!abort.signal.aborted) setStatus(`Could not check the recording: ${error instanceof Error ? error.message : String(error)}.`) }
    finally { if (mounted.current && controller.current === abort) { controller.current = null; setBusy(false) } }
  }
  const getFeedback = async () => {
    if (!report) return
    let service = selectedService(provider), key = apiKey.trim()
    if (!key && provider === 'groq' && groqKey.trim()) { service = selectedService('groq'); key = groqKey.trim() }
    if (!key) { setFeedbackStatus('Add an AI key (DeepSeek or Groq) in AI settings first.'); return }
    const read = analysisPassage.slice(report.orig[report.firstO].start, report.orig[report.lastO].end).slice(0, 6000)
    const system = `You are a friendly English pronunciation and reading-fluency coach for an English learner. You receive the passage read, what automatic speech recognition heard, and measurements. Recognition can correct accents, so correct words are not proof of perfect pronunciation. Explain likely problems without inventing them. Write all text in ${prefs.lang || 'English'}, keeping English words and examples in English. Return only JSON: {"summary":"2-3 sentences","strengths":["..."],"issues":[{"word":"expected word","heard":"what was heard","tip":"short practical tip"}],"fluency":"comment on pace and pauses","practice":["3-5 short English sentences"]}.`
    const user = JSON.stringify({ passage_read: read, heard: report.transcript.slice(0,6000), accuracy_percent: report.accuracy, words_read: report.attempted, reading_wpm: report.wpm, reader_target_wpm: speed, different_words_heard: report.substitutions.slice(0,60), words_not_heard: report.omissions.slice(0,60), extra_words: report.insertions.slice(0,40), fillers: report.fillers, repeated_words: report.repeats, long_pauses_before: [...report.pauseBefore.entries()].slice(0,40).map(([i, seconds]) => `${report.orig[i].text} (${seconds.toFixed(1)} s)`) })
    const messages = [{ role: 'system', content: system }, { role: 'user', content: user }]
    const payload = service.provider === 'deepseek' ? { model: service.model, thinking: { type: 'disabled' }, max_tokens: 2048, response_format: { type: 'json_object' }, messages } : { model: service.model, temperature: .4, max_completion_tokens: 3000, reasoning_effort: 'low', include_reasoning: false, response_format: { type: 'json_object' }, messages }
    const abort = new AbortController(); controller.current?.abort(); controller.current = abort; const timer = setTimeout(() => abort.abort(), 90000); setBusy(true); setFeedbackStatus(`Asking ${service.providerName}…`)
    try {
      const response = await fetch(service.provider === 'deepseek' ? 'https://api.deepseek.com/chat/completions' : 'https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(payload), signal: abort.signal })
      if (!response.ok) throw new Error(`${service.providerName} request failed (${response.status})`)
      const content: string = (await response.json()).choices?.[0]?.message?.content || ''
      let result: Feedback | string = content || 'No feedback was returned.'
      try { const start = content.indexOf('{'), end = content.lastIndexOf('}'); if (start >= 0 && end > start) result = JSON.parse(content.slice(start, end + 1)) } catch { /* Show the response as plain text. */ }
      setFeedback(result); setFeedbackStatus(`Feedback by ${service.providerName}.`)
    } catch (error) { setFeedbackStatus(`Could not get feedback: ${error instanceof Error ? error.message : String(error)}.`) }
    finally { clearTimeout(timer); if (mounted.current) { setBusy(false); if (controller.current === abort) controller.current = null } }
  }
  return <dialog ref={dialog} className="sr-dialog ra-dialog" aria-labelledby="ra-title" onClose={() => setOpened(false)} onCancel={() => setOpened(false)}><header><h2 id="ra-title">Read-aloud check</h2><button type="button" onClick={() => setOpened(false)} aria-label="Close">×</button></header><div>
    {view === 'setup' ? <><p>Press Start, read the passage out loud while it plays, and press Stop when you finish. The passage voice is muted while you record.</p><fieldset className="ra-choice"><legend>Transcription</legend><label><input type="radio" name="ra-engine" checked={prefs.engine !== 'groq'} onChange={() => setPrefs({ ...prefs, engine: 'local' })} /><span><b>On this device · free</b><small>Your voice stays on this device. The first use downloads a speech model; it can be slower and less accurate.</small></span></label><label><input type="radio" name="ra-engine" checked={prefs.engine === 'groq'} onChange={() => setPrefs({ ...prefs, engine: 'groq' })} /><span><b>Groq Whisper · your key</b><small>Your recording is sent to Groq and billed to your key.</small></span></label></fieldset>{prefs.engine === 'groq' && <label>Groq API key<input type="password" autoComplete="off" value={groqKey} onChange={event => setGroqKey(event.target.value)} /></label>}<label>Feedback language<select value={prefs.lang || 'English'} onChange={event => setPrefs({ ...prefs, lang: event.target.value })}><option value="Spanish">Spanish</option><option value="English">English</option></select></label><button type="button" onClick={() => void start()}>🎙 Start recording</button></> : <><audio controls src={recordedUrl || undefined} /><p role="status">{status}</p>{report && <><div className="ra-cards"><div><strong>{report.accuracy}%</strong>Words read correctly</div><div><strong>{report.wpm}</strong>Your WPM · reader at {speed}</div><div><strong>{report.attempted}</strong>Words read of {report.total}</div><div><strong>{report.hesitations}</strong>Long pauses</div></div><div className="ra-text">{passageReport(analysisPassage, report)}</div><p>Underlined: different word heard · struck through: not heard · brackets: extra words · ⏸ long pause</p>{report.substitutions.length > 0 && <><h3>Words to review</h3><ul>{report.substitutions.slice(0,30).map((item,index) => <li key={index}><b>{item.expected}</b> → heard “{item.heard}”</li>)}</ul></>}<p>Speech recognition often corrects accents, so a word marked correct may still need work; differences are the strongest clues. Fillers: {report.fillers} · repeated words: {report.repeats}.</p><h3>AI feedback</h3><button type="button" disabled={busy} onClick={() => void getFeedback()}>✨ Get AI feedback</button><p role="status">{feedbackStatus}</p>{typeof feedback === 'string' ? <p>{feedback}</p> : feedback && <><p>{feedback.summary}</p><ul>{feedback.strengths?.map((item,index) => <li key={index}>{item}</li>)}</ul><ul>{feedback.issues?.map((item,index) => <li key={index}><b>{item.word}</b> {item.heard && `(“${item.heard}”)`}: {item.tip}</li>)}</ul><p>{feedback.fluency}</p><ul>{feedback.practice?.map((item,index) => <li key={index}>{item}</li>)}</ul></>}</>}<button type="button" onClick={() => { setView('setup'); setStatus('') }}>↺ Try again</button>{!report && recorded && <button type="button" disabled={busy} onClick={() => void analyze(recorded, analysisPassage, fraction.current)}>Transcribe again</button>}</>}
    {view === 'setup' && <p role="status">{status}</p>}{historyItems.length > 0 && <section><h3>Your progress</h3><table className="ra-history"><thead><tr><th>Date</th><th>Reading</th><th>Accuracy</th><th>WPM</th></tr></thead><tbody>{historyItems.slice(0,8).map((item,index) => <tr key={index}><td>{new Date(item.at).toLocaleDateString(undefined, { day:'numeric', month:'short' })}</td><td>{String(item.title || '').slice(0,28)}</td><td>{item.accuracy}%</td><td>{item.wpm}</td></tr>)}</tbody></table></section>}
  </div></dialog>
}
