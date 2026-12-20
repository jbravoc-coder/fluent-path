import type { SourceInfo } from './reading-service'
type Curated = { id: string; groupId?: string; title: string; text: string; words: number; source: string; license?: string; credits?: Record<string, string>; audio?: string; cover?: string; timings?: unknown }
export type FoundReading = { title: string; passage: string; cover: string | null; sourceInfo: SourceInfo | null; audio: string | null; timings?: unknown; note?: string }
export type ReadingSource = 'wiki' | 'gutenberg' | 'storybooks' | 'voa'
const cache = new Map<string, Promise<Curated[]>>()
const bags = new Map<string, string[]>()
const lastTopics = new Map<string, string>()
async function catalog(source: 'storybooks' | 'voa'): Promise<Curated[]> {
  if (!cache.has(source)) {
    const request = fetch(`/miniapps/speed-reader/data/${source}.json`).then(response => { if (!response.ok) throw new Error('Reading catalog unavailable'); return response.json() as Promise<Curated[]> }).catch(error => { cache.delete(source); throw error })
    cache.set(source, request)
  }
  return cache.get(source)!
}
export async function sourceInfo(source: ReadingSource, minutes: number): Promise<string> {
  if (source !== 'storybooks' && source !== 'voa') return ''
  const eligible = (await catalog(source)).filter(item => item.words <= minutes * 150)
  const topics = new Set(eligible.map(item => item.groupId || item.id)).size
  return eligible.length ? `${eligible.length} readings and excerpts · ${topics} different ${topics === 1 ? 'topic' : 'topics'}.` : 'No readings fit. Choose a longer reading time.'
}
function chooseCurated(source: string, minutes: number, eligible: Curated[]): Curated {
  const key = `${source}:${minutes}`, groups = new Map<string, Curated[]>()
  for (const item of eligible) { const id = item.groupId || item.id; groups.set(id, [...(groups.get(id) || []), item]) }
  let bag = bags.get(key)
  if (!bag?.length || bag.some(id => !groups.has(id))) {
    bag = [...groups.keys()]
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] }
    if (bag.length > 1 && bag[bag.length - 1] === lastTopics.get(source)) [bag[bag.length - 1], bag[0]] = [bag[0], bag[bag.length - 1]]
    bags.set(key, bag)
  }
  const group = bag.pop()!; lastTopics.set(source, group)
  const choices = groups.get(group)!, longest = Math.max(...choices.map(item => item.words))
  const filling = choices.filter(item => item.words >= longest * .6)
  return filling[Math.floor(Math.random() * filling.length)]
}
type Classic = { id: number; title: string; author: string; url: string; paragraphs: string[] }
async function findClassic(minutes: number): Promise<FoundReading> {
  const response = await fetch('/miniapps/speed-reader/data/classics.json')
  if (!response.ok) throw new Error('Classics catalog unavailable')
  const books: Classic[] = await response.json()
  const book = books[Math.floor(Math.random() * books.length)]
  if (!book?.paragraphs?.length) throw new Error('Classics catalog is empty')
  const limit = minutes * 150, start = Math.floor(Math.random() * book.paragraphs.length)
  const parts: string[] = []; let count = 0
  for (let index = start; index < book.paragraphs.length; index++) {
    const words = book.paragraphs[index].split(/\s+/)
    if (count + words.length > limit) {
      if (!parts.length) parts.push(words.slice(0, limit).join(' '))
      break
    }
    parts.push(book.paragraphs[index]); count += words.length
    if (count >= limit * .8) break
  }
  const text = parts.join('\n\n')
  return { title: book.title, passage: text, cover: null, sourceInfo: { name: 'Project Gutenberg', url: book.url, credit: book.author, originalText: text }, audio: null }
}
export async function findReading(source: ReadingSource, minutes: number): Promise<FoundReading> {
  if (source === 'storybooks' || source === 'voa') {
    const eligible = (await catalog(source)).filter(item => item.words <= minutes * 150)
    if (!eligible.length) throw new Error('No readings fit that duration. Try a longer duration.')
    const item = chooseCurated(source, minutes, eligible)
    return { title: item.title, passage: item.text, cover: item.cover || null, sourceInfo: { name: source === 'voa' ? 'VOA Learning English' : 'Storybooks Canada / African Storybook', url: item.source, license: item.license, credit: Object.entries(item.credits || {}).map(([key, value]) => `${key}: ${value}`).join(' · '), audio: item.audio, originalText: item.text }, audio: item.audio || null, timings: item.timings }
  }
  if (source === 'wiki') {
    const params = new URLSearchParams({ action: 'query', generator: 'random', grnnamespace: '0', grnlimit: '1', prop: 'extracts', exintro: '1', explaintext: '1', format: 'json', origin: '*' })
    const response = await fetch(`https://simple.wikipedia.org/w/api.php?${params}`)
    if (!response.ok) throw new Error('Simple Wikipedia is unavailable')
    const result = await response.json(), page = Object.values(result.query?.pages || {})[0] as { title?: string; extract?: string } | undefined
    if (!page?.extract?.trim() || !page.title) throw new Error('This article has no introduction. Try again.')
    const passage = page.extract.trim().split(/\s+/).slice(0, minutes * 150).join(' ')
    return { title: page.title, passage, cover: null, sourceInfo: { name: 'Simple English Wikipedia', url: `https://simple.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`, license: 'https://creativecommons.org/licenses/by-sa/4.0/', credit: 'Simple English Wikipedia contributors', originalText: passage }, audio: null }
  }
  try {
    const response = await fetch(`/api/reading?minutes=${encodeURIComponent(minutes)}&source=${source}`)
    if (!response.ok) throw new Error('Classics service unavailable')
    const data = await response.json()
    if (data.error || !data.text || !data.title) throw new Error(data.error || 'Reading service returned an invalid response')
    return { title: data.title, passage: data.text, cover: null, sourceInfo: null, audio: null, note: data.note }
  } catch { return findClassic(minutes) }
}
