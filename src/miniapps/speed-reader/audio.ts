import { plainPassage } from './reader-model'
import { validateWordTimings, type WordTiming } from './timings'

export type SpeechChunk = { text: string; units: { text: string; index: number }[] }
export function speechChunks(text: string): SpeechChunk[] {
  const segmenter = (Intl as unknown as { Segmenter?: new (locale: string, options: { granularity: 'sentence' }) => { segment: (value: string) => Iterable<{ index: number; segment: string }> } }).Segmenter
  const parts = segmenter ? Array.from(new segmenter('en', { granularity: 'sentence' }).segment(text)) : []
  const chunks: SpeechChunk[] = []
  let index = 0, sentence = 0, start = 0, end = 0, units: SpeechChunk['units'] = []
  const flush = () => { if (units.length) chunks.push({ text: text.slice(start, end), units }); units = [] }
  for (const match of text.matchAll(/\S+/g)) {
    const offset = match.index
    while (parts[sentence + 1]?.index <= offset) {
      if (!/\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sr|Jr)\.$/i.test(parts[sentence].segment.trimEnd())) flush()
      sentence++
    }
    const next = offset + match[0].length
    if (units.length && next - start > 180) flush()
    if (!units.length) start = offset
    units.push({ text: match[0], index: index++ }); end = next
  }
  flush()
  return chunks
}
export type SynthesizedAudio = { blob: Blob; duration: number; timings: WordTiming[] }
export function generateKokoro(passage: string, voice: string, onProgress: (message: string) => void): { promise: Promise<SynthesizedAudio>; cancel: () => void } {
  let rejectJob: (error: Error) => void = () => {}
  let timer: ReturnType<typeof setTimeout>
  const worker = new Worker(new URL('./kokoro.worker.js', import.meta.url), { type: 'module' })
  let done = false
  const cancel = () => { if (!done) { done = true; clearTimeout(timer); worker.terminate(); rejectJob(new DOMException('Audio generation stopped.', 'AbortError')) } }
  const promise = new Promise<SynthesizedAudio>((resolve, reject) => {
    rejectJob = reject
    const deadline = () => { clearTimeout(timer); timer = setTimeout(() => { if (!done) { done = true; worker.terminate(); reject(new Error('Kokoro stopped responding. Try again.')) } }, 120000) }
    worker.onmessage = ({ data }) => {
      if (data.status) { deadline(); onProgress(data.status); return }
      done = true; clearTimeout(timer); worker.terminate()
      if (data.error) reject(new Error(data.error))
      else resolve({ blob: new Blob([data.data], { type: 'audio/wav' }), duration: data.duration, timings: validateWordTimings(data.timings, data.duration, speechChunks(plainPassage(passage)).reduce((sum, chunk) => sum + chunk.units.length, 0)) })
    }
    worker.onerror = () => { if (!done) { done = true; clearTimeout(timer); worker.terminate(); reject(new Error('Kokoro could not start in this browser.')) } }
    deadline(); worker.postMessage({ chunks: speechChunks(plainPassage(passage)), voice, preview: false })
  })
  return { promise, cancel }
}
export function alignAudio(blob: Blob, passage: string, duration: number, onProgress: (message: string) => void): { promise: Promise<WordTiming[]>; cancel: () => void } {
  let worker: Worker | null = null, cancelled = false, rejectJob: (error: Error) => void = () => {}
  const cancel = () => { if (!cancelled) { cancelled = true; worker?.terminate(); rejectJob(new DOMException('Alignment stopped.', 'AbortError')) } }
  const promise = new Promise<WordTiming[]>((resolve, reject) => {
    rejectJob = reject
    void (async () => {
      let context: AudioContext | undefined
      try {
        if (!window.AudioContext || !window.OfflineAudioContext) throw new Error('Audio processing is unavailable in this browser.')
        onProgress('Preparing audio on this device…')
        context = new AudioContext()
        const decoded = await context.decodeAudioData(await blob.arrayBuffer())
        if (cancelled) return
        const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000)
        const source = offline.createBufferSource(); source.buffer = decoded; source.connect(offline.destination); source.start()
        const samples = (await offline.startRendering()).getChannelData(0).slice()
        if (cancelled) return
        worker = new Worker('/miniapps/speed-reader/vendor/alignment/worker.js?v=2', { type: 'module' })
        worker.onmessage = ({ data }) => {
          if (cancelled) return
          if (data.type === 'progress') { onProgress(data.message); return }
          worker?.terminate(); worker = null; cancelled = true
          if (data.type === 'error') reject(new Error(data.message))
          else resolve(validateWordTimings(data.marks, duration || decoded.duration, plainPassage(passage).trim().match(/\S+/g)?.length || 0))
        }
        worker.onerror = event => { if (!cancelled) { cancelled = true; worker?.terminate(); reject(new Error(`The local alignment model could not start: ${event.message}`)) } }
        worker.postMessage({ text: plainPassage(passage), samples }, [samples.buffer])
      } catch (error) { if (!cancelled) { cancelled = true; reject(error) } }
      finally { if (context) await context.close().catch(() => {}) }
    })()
  })
  return { promise, cancel }
}
