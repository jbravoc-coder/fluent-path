import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DictionaryDrawer } from './DictionaryDrawer'
import { groupInterval, tokenize, type ReaderSettings } from './reader-model'
import { followScrollTop, validateWordTimings, wordAtOrBefore } from './timings'

function marked(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /\*\*(.+?)\*\*/gs
  let last = 0, match: RegExpExecArray | null
  while ((match = pattern.exec(text))) {
    nodes.push(text.slice(last, match.index), <strong key={match.index}>{match[1]}</strong>)
    last = pattern.lastIndex
  }
  nodes.push(text.slice(last))
  return nodes
}

// Split into words after parsing bold spans so marks which cover part of a word
// still map to the same timestamp and whitespace is retained.
function scrollContent(text: string, activeWord: number): ReactNode[] {
  let index = 0
  return text.trim().split(/\n\s*\n/).map((paragraph, paragraphIndex) => {
    const result: ReactNode[] = []
    let parts: ReactNode[] = [], wordIndex = -1, partKey = 0
    const flush = () => {
      if (wordIndex < 0) return
      result.push(<span className="sync-word" data-index={wordIndex} aria-current={wordIndex === activeWord ? 'true' : undefined} key={`word-${wordIndex}`}>{parts}</span>)
      parts = []; wordIndex = -1
    }
    const expression = /\*\*(.+?)\*\*/gs
    let last = 0, match: RegExpExecArray | null
    const append = (value: string, strong: boolean) => {
      for (const [piece] of value.matchAll(/\s+|\S+/g)) {
        if (/^\s/.test(piece)) { flush(); result.push(piece); continue }
        if (wordIndex < 0) wordIndex = index++
        parts.push(strong ? <strong key={partKey++}>{piece}</strong> : piece)
      }
    }
    while ((match = expression.exec(paragraph))) { append(paragraph.slice(last, match.index), false); append(match[1], true); last = expression.lastIndex }
    append(paragraph.slice(last), false); flush()
    return <p key={paragraphIndex}>{result}</p>
  })
}

export type ReaderControl = { play: () => void; pause: () => void; progress: () => number; isFinished: () => boolean }

type Props = {
  passage: string
  resetToken: number
  settings: ReaderSettings
  audioUrl: string | null
  audioDuration: number
  audioTimings: unknown
  onOpenLibrary: () => void
  onOpenSettings: () => void
  onOpenAudio: () => void
  onMatchAudio: (value: boolean) => void
  onAudioError: (message: string) => void
  audioRef: React.RefObject<HTMLAudioElement | null>
  readerControl?: React.RefObject<ReaderControl | null>
  onReadAloud?: () => void
  recording?: boolean
  muted?: boolean
}
export function ReaderStage({ passage, resetToken, settings, audioUrl, audioDuration, audioTimings, onOpenLibrary, onOpenSettings, onOpenAudio, onMatchAudio, onAudioError, audioRef, readerControl, onReadAloud, recording, muted }: Props) {
  const words = useMemo(() => tokenize(passage), [passage])
  const marks = useMemo(() => validateWordTimings(audioTimings, audioDuration, words.length), [audioTimings, audioDuration, words.length])
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [finished, setFinished] = useState(false)
  const [focus, setFocus] = useState(false)
  const [term, setTerm] = useState('')
  const [activeWord, setActiveWord] = useState(-1)
  const content = useMemo(() => scrollContent(passage, activeWord), [passage, activeWord])
  const stageRef = useRef<HTMLDivElement>(null)
  const passageRef = useRef<HTMLDivElement>(null)
  const selectionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const audioError = useRef(onAudioError)
  audioError.current = onAudioError
  const scroll = settings.group === 'scroll'
  const group = Math.max(1, Number(settings.group) || 1)
  const speed = Math.max(1, Number(settings.speed) || 100)
  const followsAudio = !muted && scroll && settings.matchAudioLength && Boolean(audioUrl) && audioDuration > 0
  const duration = followsAudio ? audioDuration : words.length * 60 / speed
  const total = Math.ceil(words.length / group)
  const stop = useCallback(() => { setPlaying(false); audioRef.current?.pause() }, [audioRef])
  const start = useCallback(() => { if (finished) { setIndex(0); setProgress(0); setFinished(false) }; if (words.length) setPlaying(true) }, [finished, words.length])
  const reset = useCallback(() => { stop(); setFinished(false); setIndex(0); setProgress(0); setActiveWord(-1); if (stageRef.current) stageRef.current.scrollTop = 0; if (audioRef.current) audioRef.current.currentTime = 0 }, [stop, audioRef])
  useEffect(() => { reset() }, [passage, resetToken, settings.group, reset])
  useEffect(() => () => { clearTimeout(selectionTimer.current); audioRef.current?.pause() }, [audioRef])

  useEffect(() => {
    if (!playing || scroll) return
    const timer = window.setTimeout(() => {
      if (index + 1 >= total) { setFinished(true); setPlaying(false) }
      else setIndex(index + 1)
    }, groupInterval(words, index, group, speed, Number(settings.pause) || 0))
    return () => clearTimeout(timer)
  }, [playing, scroll, index, total, words, group, speed, settings.pause])

  useEffect(() => {
    if (!playing || !scroll || !duration) return
    let frame = 0, start = 0, last = 0, cancelled = false
    let delay: ReturnType<typeof setTimeout> | undefined
    const advance = (now: number) => {
      if (cancelled) return
      if (!last) last = now
      const delta = (now - last) / 1000
      last = now
      if (followsAudio && audioRef.current) {
        const current = audioRef.current.currentTime
        const next = Math.min(1, current / duration)
        setProgress(next)
        setActiveWord(wordAtOrBefore(marks, current))
        if (audioRef.current.ended || next >= 1) { setFinished(true); setPlaying(false); return }
      } else {
        start += Math.min(.05, delta) / duration
        const next = Math.min(1, base + start)
        setProgress(next)
        if (next >= 1) { setFinished(true); setPlaying(false); return }
      }
      frame = requestAnimationFrame(advance)
    }
    const base = progress
    const begin = async () => {
      if (followsAudio && audioRef.current) {
        try {
          audioRef.current.currentTime = progress * duration
          await audioRef.current.play()
          if (cancelled) { audioRef.current.pause(); return }
        } catch { if (!cancelled) { setPlaying(false); audioError.current('Audio could not play. Check the recording in the Audio tab and try again.') }; return }
      }
      if (!cancelled) frame = requestAnimationFrame(advance)
    }
    if (!followsAudio && progress === 0) delay = setTimeout(begin, 2000)
    else void begin()
    return () => { cancelled = true; clearTimeout(delay); cancelAnimationFrame(frame) }
    // Progress changes on every frame; restarting this effect would interrupt playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, scroll, duration, followsAudio, audioRef, marks])

  useEffect(() => {
    const container = stageRef.current, contentElement = passageRef.current
    if (!scroll || !container || !contentElement) return
    if (followsAudio && marks.length) {
      if (activeWord < 0) return
      const node = contentElement.querySelector<HTMLElement>(`[data-index="${activeWord}"]`)
      if (node) {
        const bounds = container.getBoundingClientRect(), word = node.getBoundingClientRect()
        const target = followScrollTop(container.scrollTop, container.clientHeight, word.top - bounds.top, word.bottom - bounds.top)
        if (target !== null) container.scrollTop = target
      }
    } else {
      container.scrollTop = Math.max(0, contentElement.offsetHeight - container.clientHeight) * progress
    }
  }, [progress, activeWord, scroll, followsAudio, marks.length])

  const step = useCallback((direction: number) => {
    if (!words.length) return
    stop(); setFinished(false)
    if (!scroll) setIndex(value => Math.max(0, Math.min(total - 1, value + direction)))
    else if (followsAudio && marks.length) {
      const time = Math.max(0, Math.min(duration, progress * duration + direction * 3))
      setProgress(time / duration); setActiveWord(wordAtOrBefore(marks, time))
      if (audioRef.current) audioRef.current.currentTime = time
    } else {
      const container = stageRef.current, text = passageRef.current
      const travel = Math.max(1, (text?.offsetHeight || 0) - (container?.clientHeight || 0))
      setProgress(value => Math.max(0, Math.min(1, value + direction * (container?.clientHeight || 0) * .6 / travel)))
    }
  }, [words.length, stop, scroll, total, followsAudio, marks, duration, progress, audioRef])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"], dialog') || term) return
      if (event.key === ' ' && !event.repeat && !target?.closest('button, summary') && words.length) { event.preventDefault(); if (playing) stop(); else start() }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); step(event.key === 'ArrowLeft' ? -1 : 1) }
      if (event.key === 'Escape' && focus) setFocus(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [step, focus, term, words.length, playing, stop, start])
  const selectWord = useCallback(() => {
    clearTimeout(selectionTimer.current)
    selectionTimer.current = setTimeout(() => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed || !selection.rangeCount || !stageRef.current?.contains(selection.getRangeAt(0).commonAncestorContainer)) return
      const value = selection.toString().trim()
      if (value && value.length <= 100) { stop(); setTerm(value) }
    }, 350)
  }, [stop])
  useEffect(() => { document.addEventListener('selectionchange', selectWord); return () => document.removeEventListener('selectionchange', selectWord) }, [selectWord])
  useEffect(() => {
    const player = audioRef.current
    if (!player || !followsAudio || !duration) return
    const update = () => { if (playing || (player.paused && player.currentTime === 0)) return; setProgress(Math.min(1, player.currentTime / duration)); setActiveWord(wordAtOrBefore(marks, player.currentTime)) }
    player.addEventListener('timeupdate', update); player.addEventListener('seeked', update)
    return () => { player.removeEventListener('timeupdate', update); player.removeEventListener('seeked', update) }
  }, [audioRef, followsAudio, duration, playing, marks])
  const fraction = scroll ? progress : finished ? 1 : Math.min(1, index * group / (words.length || 1))
  const remaining = Math.ceil((1 - fraction) * duration)
  if (readerControl) readerControl.current = { play: start, pause: stop, progress: () => fraction, isFinished: () => finished }
  return <div className={`sr-reader-shell${focus ? ' sr-focus' : ''}`}>
    <header className="sr-top"><div><small>English Lab</small><h1>Speed Reader</h1></div><div><button type="button" onClick={onOpenLibrary}>My readings</button><button type="button" aria-label="Enter focus mode" aria-pressed={focus} onClick={() => setFocus(!focus)}>⛶</button></div></header>
    <section className="sr-reader" aria-label="Reading view">
      {focus && <button className="sr-focus-exit" type="button" onClick={() => setFocus(false)} aria-label="Exit focus mode">⤢</button>}
      <div className={`sr-stage${scroll && words.length ? ' sr-scrolling' : ''}`} ref={stageRef} onMouseUp={selectWord} onTouchEnd={selectWord} onClick={event => {
        if (!followsAudio || !marks.length || window.getSelection()?.toString()) return
        const node = (event.target as HTMLElement).closest<HTMLElement>('.sync-word')
        const mark = marks.find(item => item.index === Number(node?.dataset.index))
        if (mark && audioRef.current) { const time = mark.start + Math.min(.01, (mark.end - mark.start) / 2); audioRef.current.currentTime = time; setProgress(time / duration); setActiveWord(mark.index); setFinished(false) }
      }}>
        {!words.length ? <p className="sr-empty">Open My readings to add a passage.</p> : scroll ? <div ref={passageRef} className="sr-scroll-content" style={{ fontSize: `clamp(18px, ${Number(settings.font) * .59}px, 8vw)` }}>{content}</div> : <div className="sr-word" style={{ fontSize: `clamp(26px, 8.5vw, ${Number(settings.font)}px)` }}>{words.slice(index * group, index * group + group).map((word, i) => <span key={i}>{i > 0 && ' '}{marked(word)}</span>)}</div>}
      </div>
      <div className="sr-footer"><div className="sr-controls"><button type="button" disabled={!words.length} onClick={reset} aria-label="Restart">↺</button><div><button type="button" disabled={!words.length} onClick={() => step(-1)} aria-label="Go back">‹</button><button type="button" disabled={!words.length} onClick={() => { if (playing) stop(); else start() }}>{playing ? 'Ⅱ Pause' : finished ? '↺ Replay' : '▶ Play'}</button><button type="button" disabled={!words.length} onClick={() => step(1)} aria-label="Go forward">›</button></div><span className="sr-pace"><button type="button" onClick={onOpenSettings}>{followsAudio ? Math.round(words.length * 60 / duration) : speed} WPM</button><details><summary aria-label="Read-aloud pace guide">ⓘ</summary><div><h3>Read-aloud pace</h3><table><thead><tr><th>WPM</th><th>General guide</th></tr></thead><tbody>{[[60,80,'Slow, with frequent pauses'],[80,100,'Moderate'],[100,120,'Suitable for intermediate learners'],[120,140,'Good fluency'],[140,160,'Advanced fluency'],[160,180,'Brisk, natural pace'],[180,Infinity,'Fast, possibly rushed']].map(([min,max,label]) => <tr key={String(min)} aria-current={speed >= Number(min) && speed < Number(max) ? 'true' : undefined}><th>{String(min)}–{max === Infinity ? '200+' : String(max)}</th><td>{label}</td></tr>)}</tbody></table></div></details></span></div>
        <div className="sr-track" role="progressbar" aria-label="Reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}><div style={{ width: `${fraction * 100}%` }} /></div>
        <div className="sr-stats"><span>{Math.round(fraction * 100)}%</span><span className="sr-middle"><button type="button" aria-pressed={followsAudio} onClick={() => { if (!scroll) { onOpenSettings(); return }; if (!audioUrl || !audioDuration) { onOpenAudio(); return }; stop(); onMatchAudio(!settings.matchAudioLength) }}>Match audio</button>{onReadAloud && <button type="button" onClick={onReadAloud} aria-label={recording ? "Stop recording" : "Read aloud check"}>{recording ? "■ Stop" : "🎙 Read aloud"}</button>}</span><span>{words.length ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} left` : '—'}</span></div>
        <span className="sr-only" role="status">{finished ? 'Passage complete' : ''}</span>
      </div>
    </section>
    <DictionaryDrawer term={term} onClose={() => { setTerm(''); window.getSelection()?.removeAllRanges() }} />
  </div>
}
