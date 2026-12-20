import { useServices } from '../../features/services/store'

export async function translateToEnglish(text: string, signal?: AbortSignal): Promise<string> {
  if (!useServices.getState().translationEnabled) throw new Error('Translation is disabled in Services & Integrations.')
  const value = text.trim()
  if (!value) throw new Error('Enter text to translate.')
  if (new TextEncoder().encode(value).length > 500) throw new Error('Use at most 500 UTF-8 bytes per translation.')
  const params = new URLSearchParams({ q: value, langpair: 'es|en' })
  const response = await fetch(`https://api.mymemory.translated.net/get?${params}`, { signal })
  if (!response.ok) throw new Error('The translation service is unavailable. Please try again.')
  const data: unknown = await response.json()
  if (!data || typeof data !== 'object') throw new Error('The translation service returned an invalid response.')
  const payload = data as { responseStatus?: number; responseDetails?: string; responseData?: { translatedText?: unknown } }
  if (payload.responseStatus !== 200 || typeof payload.responseData?.translatedText !== 'string' || !payload.responseData.translatedText.trim()) throw new Error('The translation could not be completed. Please try again later.')
  return payload.responseData.translatedText
}
