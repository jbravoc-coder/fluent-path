import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, FileText, Globe, Sparkles, Upload } from 'lucide-react'
import { listAvailableReadings } from './library'
import { deleteAvailableReading, getAvailableReading, saveDraft, type ReadingDraft, type ReadingRecord, type SourceInfo } from './reading-service'
import { plainPassage, tokenize, type ReaderSettings } from './reader-model'
import { StressEditor } from './StressEditor'
import { findReading, sourceInfo as describeSource, type FoundReading, type ReadingSource } from './sources'
import { generateReading, selectedService } from './ai'
import type { AudioData } from './AudioPanel'
import defaultReading from './default-reading.json'

export const SAMPLE = `In to**day's** **rap**idly **chang**ing world, continuous learning has become an essential part of both personal and professional development.\n\nIn the past, individuals could acquire a particular set of skills and rely on them throughout their careers. However, technological advancements have significantly transformed the way people work.\n\nProfessionals who are **will**ing to embrace change and acquire new skills are more likely to remain competitive in the job market. Nevertheless, developing new abilities requires more than simply attending courses or reading books.\n\nIt involves **put**ting knowledge into **prac**tice, acknowledging **mis**takes and being receptive to constructive feedback. One of the greatest challenges individuals face is finding the time to learn while managing their daily responsibilities.\n\nAlthough maintaining a balance between work, family and education can be demanding, establishing realistic goals and developing consistent habits can make the process more manageable. Furthermore, continuous learning should not be regarded merely as a means of advancing one's career. It can also broaden one's perspective, strengthen critical thinking and increase self-confidence.\n\nUltimately, success does not necessarily depend on how quickly someone learns, but rather on their willingness to persevere despite setbacks. Those who view mistakes as opportunities to grow are better prepared to adapt to future challenges.`

type Props = {
  defaultReadingId?: string
  onSetDefault: (id: string) => void
  settings: ReaderSettings
  saveRef: React.RefObject<(() => Promise<boolean>) | null>
  editingRef: React.RefObject<boolean>
  onSavedWithoutClosing: (item: ReadingRecord) => void
  onRead: (item: ReadingRecord) => void
  onSample: (passage: string) => void
  apiKey: string
  onEditStart: (item?: ReadingRecord, text?: string) => void
  onCuratedAudio: (reading: FoundReading, blob: Blob) => void
  onCancelPrepare: () => void
  onPrepareSave: (passage: string, includeStress: boolean, includeAudio: boolean, existing: ReadingRecord | undefined, status: (value: string) => void) => Promise<{ passage: string; audio: AudioData | null; generated: boolean }>
  onImport: () => void
  onExport: (id?: string) => void
  onShare: (id: string) => void
  onEditTools: (passage: string, update: (value: string) => void) => React.ReactNode
}
function coverIsSafe(cover: unknown): cover is string {
  return typeof cover === 'string' && (/^data:image\/(jpeg|png|webp);base64,/i.test(cover) || /^https:\/\/storybookscanada\.globalstorybooks\.net\/images\/\d{4}\/01\.jpg$/.test(cover) || /^\/miniapps\/speed-reader\/media\/(storybooks\/\d{4}\.jpg|voa\/cover\.svg)$/.test(cover))
}
function readingMeta(item: Pick<ReadingRecord, 'passage' | 'hasAudio'>) {
  const count = tokenize(plainPassage(item.passage || '')).length
  return [`${count} ${count === 1 ? 'word' : 'words'}`, item.passage?.includes('**') ? 'Stress marked' : '', item.hasAudio ? '🔊 Audio' : ''].filter(Boolean).join(' · ')
}
async function resizeCover(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('Could not open the image.')); image.src = url })
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    if (!side) throw new Error('Could not open the image.')
    const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 300
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not prepare the cover image.')
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 300, 300)
    return canvas.toDataURL('image/jpeg', .8)
  } finally { URL.revokeObjectURL(url) }
}
export function ReadingLibrary(props: Props) {
  const [view, setView] = useState<'home' | 'add' | 'editor' | 'random' | 'ai'>('home')
  const libraryRef = useRef<HTMLElement>(null)
  const previousView = useRef(view)
  useEffect(() => {
    if (previousView.current === view) return
    previousView.current = view
    libraryRef.current?.closest('[role=tabpanel]')?.scrollTo({ top: 0 })
    libraryRef.current?.querySelector('h3')?.focus({ preventScroll: true })
  }, [view])
  const [readings, setReadings] = useState<ReadingRecord[]>([])
  const [editing, setEditing] = useState<ReadingRecord | undefined>()
  const [title, setTitle] = useState('')
  const [passage, setPassage] = useState('')
  const draftRef = useRef(passage); draftRef.current = passage
  const [cover, setCover] = useState<string | null>(null)
  const [sourceInfo, setSourceInfo] = useState<SourceInfo | null>(null)
  const [includeAudio, setIncludeAudio] = useState(true)
  const [includeStress, setIncludeStress] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [source, setSource] = useState<ReadingSource>('wiki')
  const [minutes, setMinutes] = useState('2')
  const [sourceNote, setSourceNote] = useState('')
  const [topic, setTopic] = useState('')
  const [lastKind, setLastKind] = useState<'random' | 'ai' | null>(null)
  const [level, setLevel] = useState('B1')
  const operation = useRef<AbortController | null>(null)
  useEffect(() => () => operation.current?.abort(), [])
  useEffect(() => {
    if (view !== 'random') return
    let active = true
    void describeSource(source, Number(minutes)).then(note => { if (active) setSourceNote(note) }).catch(() => { if (active) setSourceNote('Could not load this catalog.') })
    return () => { active = false }
  }, [source, minutes, view])
  const coverGeneration = useRef(0)
  const editGeneration = useRef(0)
  const refresh = useCallback(async () => setReadings(await listAvailableReadings() as ReadingRecord[]), [])
  useEffect(() => { void refresh() }, [refresh])
  const edit = (item?: ReadingRecord, text = '') => {
    editGeneration.current++
    setLastKind(null); setEditing(item); setTitle(item?.title || ''); setPassage(item?.passage || text)
    setCover(item?.cover || null); setSourceInfo(item?.sourceInfo || null)
    setIncludeAudio(item ? Boolean(item.hasAudio || item.sourceInfo?.audio) : true); setIncludeStress(Boolean(props.apiKey.trim()))
    setStatus(''); setView('editor'); props.onEditStart(item, text)
  }
  const open = async (id: string, editMode: boolean) => {
    try {
      const item = await getAvailableReading(id)
      if (!item) throw new Error('Reading was not found.')
      if (editMode) edit(item); else props.onRead(item)
    } catch (error) { setStatus(`Could not open: ${error instanceof Error ? error.message : String(error)}`) }
  }
  const save = async (forceAudio = false, openAfter = true): Promise<boolean> => {
    setBusy(true); setStatus('')
    try {
      const keepAudio = forceAudio || includeAudio
      const prepared = await props.onPrepareSave(passage, includeStress, keepAudio, editing, setStatus)
      if (draftRef.current !== passage) throw new Error('The text changed while preparing the reading. Please save again.')
      setPassage(prepared.passage)
      const draft: ReadingDraft = { id: editing?.id, title, passage: prepared.passage, cover, sourceInfo, settings: prepared.generated ? { ...props.settings, voiceEngine: 'kokoro' } : props.settings, includeAudio: keepAudio, audioBlob: prepared.audio?.blob || null, audioMarks: prepared.audio?.timings, audioDurationSeconds: prepared.audio?.duration || 0, audioPassage: prepared.audio?.passage || '' }
      const record = await saveDraft(draft)
      setEditing(record); setTitle(record.title); await refresh(); if (openAfter) props.onRead(record); else props.onSavedWithoutClosing(record); return true
    } catch (error) { setStatus(`Could not save: ${error instanceof Error ? error.message : String(error)}`); return false }
    finally { setBusy(false) }
  }
  props.editingRef.current = view === 'editor'
  props.saveRef.current = () => save(true, false)
  const find = async () => {
    setBusy(true); setStatus('Finding a random reading…')
    try {
      const item = await findReading(source, Number(minutes))
      edit(undefined, item.passage); setLastKind('random'); setTitle(item.title); setCover(item.cover); setSourceInfo(item.sourceInfo)
      setIncludeAudio(Boolean(item.audio)); setStatus(`${tokenize(item.passage).length} words${item.note ? ` · ${item.note}` : ''}`)
      const generation = editGeneration.current
      if (item.audio) {
        try {
          const response = await fetch(item.audio)
          if (!response.ok) throw new Error('Recording unavailable')
          const blob = await response.blob()
          if (!blob.type.startsWith('audio/')) throw new Error('Invalid recording')
          if (generation !== editGeneration.current || draftRef.current !== item.passage) return
          props.onCuratedAudio(item, blob)
          setStatus(`${tokenize(item.passage).length} words · Original audio is ready.`)
        } catch { if (generation === editGeneration.current) { setIncludeAudio(false); setStatus('Original audio could not be loaded. You can save without it.') } }
      }
    } catch (error) { setStatus(`Could not find a reading: ${error instanceof Error ? error.message : String(error)}`) }
    finally { setBusy(false) }
  }
  const generate = async () => {
    setBusy(true); setStatus(`Writing a reading with ${selectedService(props.settings.aiProvider).providerName}…`)
    const controller = new AbortController(); operation.current?.abort(); operation.current = controller
    const timeout = setTimeout(() => controller.abort(), 90000)
    try {
      const result = await generateReading(topic, Number(minutes), level, props.settings.aiProvider, props.apiKey, controller.signal)
      edit(undefined, result.passage); setLastKind('ai'); setTitle(result.title); setStatus(`${tokenize(result.passage).length} words · Written by ${selectedService(props.settings.aiProvider).providerName} · ${level}`)
    } catch (error) { setStatus(`Could not generate a reading: ${error instanceof Error ? error.message : String(error)}`) }
    finally { clearTimeout(timeout); if (operation.current === controller) operation.current = null; setBusy(false) }
  }
  const remove = async (item: ReadingRecord) => {
    if (!window.confirm('Delete this saved reading and its audio?')) return
    try { await deleteAvailableReading(item.id); if (props.defaultReadingId === item.id) props.onSetDefault(''); await refresh(); setStatus('') }
    catch (error) { setStatus(`Could not delete: ${error instanceof Error ? error.message : String(error)}`) }
  }
  return <section ref={libraryRef} className="sr-library" aria-label="Readings">
    {view === 'home' && <><div className="sr-library-head"><div><h3 tabIndex={-1}>My readings</h3><p>Open a reading or add your own.</p></div><button className="sr-add-button" type="button" onClick={() => setView('add')}>＋ Add reading</button></div><ul className="sr-cards">{readings.map(item => <li className="sr-card" key={item.id}><button className="sr-card-main" type="button" onClick={() => void open(item.id, false)}>{coverIsSafe(item.cover) ? <img src={item.cover} alt="" /> : <span aria-hidden="true">▤</span>}<span><strong>{item.title}{item.id === props.defaultReadingId && <span className="sr-default-badge">Default</span>}</strong><small>{readingMeta(item)}</small></span></button><details><summary aria-label={`Actions for “${item.title}”`}>⋯</summary><div><button type="button" aria-label={`${item.id === props.defaultReadingId ? 'Use built-in default' : 'Set as default'}: ${item.title}`} onClick={event => { props.onSetDefault(item.id === props.defaultReadingId ? '' : item.id); event.currentTarget.closest('details')?.removeAttribute('open') }}>{item.id === props.defaultReadingId ? 'Use built-in default' : 'Set as default'}</button><button type="button" aria-label={`Edit “${item.title}”`} onClick={() => void open(item.id, true)}>Edit</button><button type="button" aria-label={`Export “${item.title}”`} onClick={() => props.onExport(item.id)}>Export</button><button type="button" aria-label={`Share “${item.title}”`} onClick={() => props.onShare(item.id)}>Share</button><button type="button" aria-label={`Delete “${item.title}”`} onClick={() => void remove(item)}>Delete</button></div></details></li>)}<li className="sr-card"><button className="sr-card-main" type="button" onClick={() => props.onSample(defaultReading.passage)}><span aria-hidden="true">▤</span><span><strong>Default · {defaultReading.title}</strong><small>{readingMeta({ passage: defaultReading.passage, hasAudio: true })}</small></span></button><button type="button" onClick={() => edit(undefined, defaultReading.passage)}>Edit</button></li></ul><details><summary>Library backup</summary><button type="button" onClick={() => props.onExport()}>Export all</button></details></>}
    {view === 'add' && <><div className="sr-view-heading"><button type="button" className="sr-back-link" onClick={() => setView('home')}><ArrowLeft size={16} aria-hidden="true" /> My readings</button><h3 tabIndex={-1}>Add a reading</h3><p>Choose how you want to add a reading to your library.</p></div><div className="sr-add-options"><button type="button" onClick={() => edit()}><span className="sr-option-icon"><FileText size={19} aria-hidden="true" /></span><span><strong>Write or paste text</strong><small>Create your own reading</small></span><ArrowRight className="sr-option-arrow" size={17} aria-hidden="true" /></button><button type="button" onClick={() => { setStatus(''); setView('random') }}><span className="sr-option-icon"><Globe size={19} aria-hidden="true" /></span><span><strong>Find a reading</strong><small>Explore a random reading from a source</small></span><ArrowRight className="sr-option-arrow" size={17} aria-hidden="true" /></button><button type="button" onClick={() => { setStatus(''); setView('ai') }}><span className="sr-option-icon"><Sparkles size={19} aria-hidden="true" /></span><span><strong>Generate with AI</strong><small>Choose a topic and English level</small></span><ArrowRight className="sr-option-arrow" size={17} aria-hidden="true" /></button><button type="button" onClick={props.onImport}><span className="sr-option-icon"><Upload size={19} aria-hidden="true" /></span><span><strong>Import a ZIP</strong><small>Open a shared reading archive</small></span><ArrowRight className="sr-option-arrow" size={17} aria-hidden="true" /></button></div></>}
    {view === 'random' && <><button type="button" onClick={() => setView('add')}>← Add reading</button><h3 tabIndex={-1}>Random reading</h3><label>Maximum reading time (about 150 words/min)<select value={minutes} onChange={event => setMinutes(event.target.value)}>{[1,2,3,4].map(value => <option key={value} value={value}>Up to {value} min</option>)}</select></label><label>Source<select value={source} onChange={event => setSource(event.target.value as ReadingSource)}><option value="wiki">Simple Wikipedia</option><option value="gutenberg">Classics</option><option value="storybooks">Storybooks Canada</option><option value="voa">VOA Learning English</option></select></label><p aria-live="polite">{sourceNote}</p><button type="button" disabled={busy} onClick={() => void find()}>Find a reading</button></>}
    {view === 'ai' && <><button type="button" onClick={() => setView('add')}>← Add reading</button><h3 tabIndex={-1}>Generate with AI</h3><label>What should the reading be about?<textarea rows={3} maxLength={300} value={topic} onChange={event => setTopic(event.target.value)} /></label><label>Reading time (about 150 words/min)<select value={minutes} onChange={event => setMinutes(event.target.value)}>{[1,2,3,4].map(value => <option key={value} value={value}>About {value} min</option>)}</select></label><label>English level<select value={level} onChange={event => setLevel(event.target.value)}><option value="A2">A2 · Elementary</option><option value="B1">B1 · Intermediate</option><option value="B2">B2 · Upper intermediate</option><option value="C1">C1 · Advanced</option></select></label><p>{props.apiKey ? `Uses ${selectedService(props.settings.aiProvider).providerName} with the temporary key in AI settings.` : 'Add an API key in AI settings before generating.'}</p><button type="button" disabled={busy} onClick={() => void generate()}>✨ Generate reading</button></>}
    {view === 'editor' && <><button type="button" onClick={() => { editGeneration.current++; setView('home'); void refresh() }}>← My readings</button><h3 tabIndex={-1}>{editing ? 'Edit reading' : 'New reading'}</h3>{lastKind && <button type="button" disabled={busy} onClick={() => void (lastKind === 'random' ? find() : generate())}>↻ Another reading</button>}<label>Name <input value={title} maxLength={80} placeholder="For example: My trip to the forest" onChange={event => setTitle(event.target.value)} /></label><div className="sr-cover-editor">{coverIsSafe(cover) && <img src={cover} alt="Reading cover preview" />}<label>Cover image <input type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file?.type.startsWith('image/')) return; const request = ++coverGeneration.current; void resizeCover(file).then(value => { if (request === coverGeneration.current) setCover(value) }).catch(error => setStatus(error.message)) }} /></label>{cover && <button type="button" onClick={() => { coverGeneration.current++; setCover(null) }}>Remove cover</button>}<small>Optional · saved on this device with the reading.</small></div>{sourceInfo && <p>Source: {sourceInfo.url && /^https:\/\//.test(sourceInfo.url) ? <a href={sourceInfo.url} target="_blank" rel="noopener noreferrer">{sourceInfo.name || 'Original'}</a> : sourceInfo.name} · {sourceInfo.credit} · {sourceInfo.license && /^https:\/\//.test(sourceInfo.license) ? <a href={sourceInfo.license} target="_blank" rel="noopener noreferrer">{sourceInfo.license.includes('/by-sa/') ? 'Creative Commons BY-SA' : 'Creative Commons BY'}</a> : 'Public domain'}</p>}<p>Select a syllable and tap Stress to mark it.</p><StressEditor value={passage} onChange={setPassage} /><div className="sr-editor-actions"><small>{tokenize(plainPassage(passage)).length} words</small><div><button type="button" onClick={() => setPassage(SAMPLE)}>Sample</button><button type="button" onClick={() => setPassage('')}>Clear</button></div></div>{props.onEditTools(passage, value => { if (draftRef.current === passage) setPassage(value); else setStatus('The passage changed. Run stress marking again.') })}<fieldset><legend>Include when saving</legend><label><input type="checkbox" checked={includeStress} disabled={busy} onChange={event => setIncludeStress(event.target.checked)} /> Stress marks</label><label><input type="checkbox" disabled={busy} checked={includeAudio} onChange={event => setIncludeAudio(event.target.checked)} /> Audio recording</label></fieldset><p>Stress marks can use the temporary AI key. Audio uses Kokoro on this device; first use downloads the model. Leave either option unchecked to save without it.</p><button type="button" disabled={busy} onClick={() => void save()}>Save &amp; read</button>{busy && <button type="button" onClick={props.onCancelPrepare}>Cancel preparation</button>}<details><summary>Original text</summary><textarea value={plainPassage(passage)} readOnly aria-label="Original passage without stress marks" /></details></>}
    <p role="status">{status}</p>
  </section>
}
