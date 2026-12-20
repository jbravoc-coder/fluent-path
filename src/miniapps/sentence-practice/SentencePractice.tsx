import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Volume2 } from 'lucide-react'
import { matchesExample, SENTENCES } from './sentences'
import '../practice/practice.css'
import './sentence-practice.css'

export default function SentencePractice() {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [compared, setCompared] = useState(false)
  const [audioStatus, setAudioStatus] = useState('')
  const speech = useRef<SpeechSynthesisUtterance | null>(null)
  const sentence = SENTENCES[index]

  function stopSpeech() {
    if (speech.current) { speech.current.onend = null; speech.current.onerror = null; window.speechSynthesis.cancel(); speech.current = null }
  }
  useEffect(() => () => { if (speech.current) { speech.current.onend = null; speech.current.onerror = null; window.speechSynthesis.cancel(); speech.current = null } }, [])
  function changeSentence(offset: number) {
    stopSpeech()
    setIndex(current => Math.max(0, Math.min(SENTENCES.length - 1, current + offset)))
    setAnswer(''); setCompared(false); setAudioStatus('')
  }
  function compare(event: FormEvent) { event.preventDefault(); if (answer.trim()) setCompared(true) }
  function playSentence() {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) { setAudioStatus('Spanish audio is not available in this browser.'); return }
    const voice = window.speechSynthesis.getVoices().find(item => /^es(?:-|_)/i.test(item.lang) || item.lang.toLowerCase() === 'es')
    if (!voice) { setAudioStatus('No Spanish voice is available on this device.'); return }
    stopSpeech()
    const utterance = new SpeechSynthesisUtterance(sentence.spanish)
    utterance.lang = voice.lang; utterance.voice = voice
    utterance.onend = () => { if (speech.current === utterance) { speech.current = null; setAudioStatus('') } }
    utterance.onerror = () => { if (speech.current === utterance) { speech.current = null; setAudioStatus('Could not play the sentence. Please try again.') } }
    speech.current = utterance
    setAudioStatus('Playing Spanish sentence.')
    window.speechSynthesis.speak(utterance)
  }
  return <main className="sentence-page">
    <div className="sentence-layout">
      <header className="sentence-header"><h1>Sentence practice</h1><p>Read the Spanish sentence and express the same meaning in English.</p></header>
      <section className="sentence-exercise" aria-label="Translation exercise">
        <div className="sentence-progress-row"><span>Sentence {index + 1} of {SENTENCES.length}</span><div className="sentence-progress-marks" aria-hidden="true">{SENTENCES.map((_, mark) => <span key={mark} className={mark === index ? 'current' : ''} />)}</div></div>
        <div className="sentence-source"><div className="sentence-source-heading"><span>Spanish</span><button type="button" className="sentence-audio" onClick={playSentence} aria-label="Play Spanish sentence"><Volume2 size={18} aria-hidden="true" /></button></div><p lang="es">{sentence.spanish}</p></div>
        <p className="sentence-audio-status" role="status">{audioStatus}</p>
        <form onSubmit={compare} className="sentence-form"><label htmlFor="sentence-answer">Your English sentence</label><textarea id="sentence-answer" lang="en" value={answer} onChange={event => { setAnswer(event.target.value); setCompared(false) }} onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); if (answer.trim()) setCompared(true) } }} placeholder="Write your translation here…" /><div className="sentence-input-meta"><span><kbd>Ctrl</kbd> or <kbd>⌘</kbd> + <kbd>Enter</kbd> to compare</span><span>{answer.length} {answer.length === 1 ? 'character' : 'characters'}</span></div><div className="sentence-submit"><button type="submit" disabled={!answer.trim()}>Compare answer</button></div></form>
        {compared && <div className="sentence-feedback" role="status"><h2>Compare with an example</h2><p>{matchesExample(answer, sentence.examples) ? 'Your answer matches an example.' : 'Compare the meaning and wording with the example below.'}</p><ul>{sentence.examples.map(example => <li key={example} lang="en">{example}</li>)}</ul><p>There may be other correct ways to express the same meaning.</p></div>}
        <div className="sentence-navigation"><button type="button" disabled={index === 0} onClick={() => changeSentence(-1)}><ArrowLeft size={16} aria-hidden="true" /> Previous sentence</button><button type="button" disabled={index === SENTENCES.length - 1} onClick={() => changeSentence(1)}>Next sentence <ArrowRight size={16} aria-hidden="true" /></button></div>
      </section>
    </div>
  </main>
}
