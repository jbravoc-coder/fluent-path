import { plainPassage } from './reader-model'
import type { TranscribedWord } from './read-aloud-model'

export async function transcribeGroq(blob: Blob, key: string, signal: AbortSignal): Promise<TranscribedWord[]> {
  if (!key.trim()) throw new Error('Enter your Groq API key first')
  if (blob.size > 24 * 1024 * 1024) throw new Error('The recording is too large for Groq (25 MB). Use On this device or read a shorter part.')
  const extension = /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm'
  const form = new FormData(); form.append('file', blob, `reading.${extension}`); form.append('model', 'whisper-large-v3-turbo'); form.append('response_format', 'verbose_json'); form.append('timestamp_granularities[]', 'word'); form.append('language', 'en'); form.append('temperature', '0')
  const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key.trim()}` }, body: form, signal })
  if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(response.status === 401 ? 'Groq rejected this key' : `Groq request failed (${response.status})${body?.error?.message ? `: ${body.error.message}` : ''}`) }
  const data = await response.json()
  if (Array.isArray(data.words) && data.words.length) return data.words.map((item: TranscribedWord) => ({ word: item.word, start: item.start, end: item.end }))
  return (data.segments || []).flatMap((segment: { text: string; start: number; end: number }) => { const words = String(segment.text || '').trim().split(/\s+/).filter(Boolean), span = (segment.end - segment.start) / Math.max(1, words.length); return words.map((word, index) => ({ word, start: segment.start + index * span, end: segment.start + (index + 1) * span })) })
}

export async function generateGroqAudio(passage: string, key: string, signal: AbortSignal): Promise<Blob> {
  if (!key.trim()) throw new Error('Enter your Groq API key.')
  const text = plainPassage(passage).replace(/\[[^\]]*\]/g, ' ').replace(/[_*#`~^|<>\\/{}\[\]]/g, ' ').replace(/[^\p{L}\p{N}.,!?;:'"\-\s]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000)
  if (!text) throw new Error('There is no text to read.')
  const response = await fetch('https://api.groq.com/openai/v1/audio/speech', { method: 'POST', headers: { Authorization: `Bearer ${key.trim()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'playai-tts', voice: 'Fritz-PlayAI', input: text, response_format: 'mp3' }), signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.blob()
}
