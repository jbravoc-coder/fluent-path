import { useServices } from '../../features/services/store'
import { useEffect, useMemo, useRef, useState } from 'react'

type Entry = {
  phonetic?: string
  phonetics?: { text?: string; audio?: string }[]
  meanings?: { partOfSpeech?: string; definitions?: { definition?: string; example?: string }[] }[]
  sourceUrls?: string[]
  license?: { name?: string; url?: string }
}

function secureUrl(value: string | undefined, host?: string): string | undefined {
  try {
    const url = new URL(value ?? '')
    return url.protocol === 'https:' && (!host || url.hostname === host) ? url.href : undefined
  } catch { return undefined }
}

export function DictionaryDrawer({ term, onClose }: { term: string; onClose: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [message, setMessage] = useState('')
  const [audioStatus, setAudioStatus] = useState('')
  const audio = useRef<HTMLAudioElement | null>(null)
  const utterance = useRef<SpeechSynthesisUtterance | null>(null)
  const generation = useRef(0)
  const stopAudio = () => {
    generation.current++
    if (audio.current) { audio.current.pause(); audio.current.src = ''; audio.current = null }
    if (utterance.current) { window.speechSynthesis?.cancel(); utterance.current = null }
  }

  const dictionaryEnabled = useServices(state => state.dictionaryEnabled)
  useEffect(() => {
    if (!term) return
    if (!dictionaryEnabled) { setEntries([]); setMessage('Dictionary lookup is disabled in Services & Integrations.'); return }
    const abort = new AbortController()
    setEntries([])
    setMessage('Searching Free Dictionary…')
    setAudioStatus('')
    fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(term)}`, { headers: { Accept: 'application/json' }, signal: abort.signal })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 404 ? 'No dictionary entry was found for this selection.' : `Dictionary request failed (${response.status}).`)
        const result: unknown = await response.json()
        if (!Array.isArray(result) || !result.length) throw new Error('No dictionary entry was found for this selection.')
        setEntries(result as Entry[])
        setMessage('')
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return
        setMessage(error instanceof TypeError ? 'Could not reach the dictionary. Check your internet connection.' : error instanceof Error ? error.message : 'Dictionary unavailable.')
      })
    return () => { abort.abort(); stopAudio() }
  }, [term, dictionaryEnabled])

  useEffect(() => {
    if (!term) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [term, onClose])

  const pronunciation = useMemo(() => {
    const all = entries.flatMap(entry => [{ text: entry.phonetic }, ...(entry.phonetics ?? [])])
    return {
      texts: [...new Set(all.map(item => item.text).filter((text): text is string => Boolean(text)))],
      urls: [...new Set(all.map(item => secureUrl('audio' in item ? item.audio : undefined)).filter((url): url is string => Boolean(url)))],
    }
  }, [entries])
  const senses = entries.flatMap(entry => (entry.meanings ?? []).flatMap(meaning => (meaning.definitions ?? []).map(definition => ({ ...definition, part: meaning.partOfSpeech })))).slice(0, 8)
  const source = entries.flatMap(entry => entry.sourceUrls ?? []).map(url => secureUrl(url, 'en.wiktionary.org')).find(Boolean)
  const license = entries.find(entry => entry.license?.name)?.license
  const cambridge = /\s/.test(term) ? `https://dictionary.cambridge.org/search/english/?q=${encodeURIComponent(term)}` : `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(term)}`

  const play = async () => {
    stopAudio()
    const current = generation.current
    for (const url of pronunciation.urls) {
      if (current !== generation.current) return
      const sound = new Audio(url)
      audio.current = sound
      setAudioStatus('Loading pronunciation…')
      try {
        await sound.play()
        if (current === generation.current) setAudioStatus('Playing dictionary recording.')
        return
      } catch { sound.src = '' }
    }
    if (current !== generation.current) return
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) { setAudioStatus('Pronunciation audio is unavailable in this browser.'); return }
    const speech = new SpeechSynthesisUtterance(term)
    utterance.current = speech
    speech.lang = 'en-US'
    const voices = speechSynthesis.getVoices()
    speech.voice = voices.find(voice => /^en-US\b/i.test(voice.lang)) || voices.find(voice => /^en\b/i.test(voice.lang)) || null
    speech.onstart = () => { if (current === generation.current) setAudioStatus('Using your device’s English voice.') }
    speech.onerror = () => { if (current === generation.current) setAudioStatus('Could not play pronunciation. Check the device voice and audio settings.') }
    setAudioStatus('Starting your device’s English voice…')
    speechSynthesis.speak(speech)
  }

  if (!term) return null
  return <aside className="dictionary-drawer open" aria-label="Dictionary">
    <header className="dictionary-head"><div><h2>{term}</h2><p>Free Dictionary</p><a className="dictionary-cambridge" href={cambridge} target="_blank" rel="noopener noreferrer">Open in Cambridge ↗</a></div><button type="button" aria-label="Close dictionary" onClick={onClose}>×</button></header>
    <div className="dictionary-body" aria-live="polite">
      {message && <p className="dictionary-status">{message}</p>}
      {!!entries.length && <section className="dictionary-pronunciation">{pronunciation.texts.map(text => <span key={text}>{text}</span>)}<button type="button" onClick={play} aria-label={`Listen to ${term} pronunciation`}>🔊 Listen to pronunciation</button><p className="dictionary-status" role="status">{audioStatus}</p></section>}
      {senses.map((sense, index) => <section className="dictionary-sense" key={index}><h3>{sense.part || 'Meaning'}</h3><p>{sense.definition || ''}</p>{sense.example && <blockquote>“{sense.example}”</blockquote>}</section>)}
      {!!entries.length && !senses.length && !pronunciation.texts.length && <p className="dictionary-status">This entry has no definition or pronunciation data.</p>}
      <p className="dictionary-source">Source: {source ? <a href={source} target="_blank" rel="noopener noreferrer">Wiktionary</a> : 'Wiktionary'} · <a href={secureUrl(license?.url, 'creativecommons.org') || 'https://creativecommons.org/licenses/by-sa/4.0/'} target="_blank" rel="noopener noreferrer">{license?.name || 'CC BY-SA'}</a></p>
    </div>
  </aside>
}
