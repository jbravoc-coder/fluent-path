import { useState, type FormEvent } from 'react'
import { matchesExample, SENTENCES } from './sentences'
import '../practice/practice.css'

export default function SentencePractice() {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [compared, setCompared] = useState(false)
  const sentence = SENTENCES[index]
  function changeSentence(offset: number) {
    setIndex(current => (current + offset + SENTENCES.length) % SENTENCES.length)
    setAnswer('')
    setCompared(false)
  }
  function compare(event: FormEvent) { event.preventDefault(); if (answer.trim()) setCompared(true) }
  return <main className="practice-page sentence-practice">
    <header><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Sentence practice</h1><p>Read the Spanish sentence and express the same meaning in English.</p></header>
    <section className="practice-card" aria-label="Translation exercise">
      <div className="sentence-progress">Sentence {index + 1} of {SENTENCES.length}</div>
      <h2>Spanish sentence</h2><p className="sentence-prompt" lang="es">{sentence.spanish}</p>
      <form onSubmit={compare}><label htmlFor="sentence-answer">Your English sentence</label><textarea id="sentence-answer" lang="en" value={answer} onChange={event => { setAnswer(event.target.value); setCompared(false) }} placeholder="Write your translation here" /><button type="submit" disabled={!answer.trim()}>Compare answer</button></form>
      {compared && <div className="sentence-feedback" role="status"><h2>Compare with an example</h2><p>{matchesExample(answer, sentence.examples) ? 'Your answer matches an example.' : 'Compare the meaning and wording with the example below.'}</p><ul>{sentence.examples.map(example => <li key={example} lang="en">{example}</li>)}</ul><p>There may be other correct ways to express the same meaning.</p></div>}
      <div className="practice-actions sentence-navigation"><button type="button" onClick={() => changeSentence(-1)}>Previous sentence</button><button type="button" onClick={() => changeSentence(1)}>Next sentence</button></div>
    </section>
  </main>
}
