import type { Category, MiniApp } from '../types'

export const catalog: MiniApp[] = [
  {
    id: 'speed-reader',
    name: 'Speed Reader',
    tagline: 'Practice reading speed and comprehension',
    description:
      'Guided reading at 60 to 600 words per minute, stress marks, and Kokoro audio. Save text and audio in your browser.',
    icon: 'book-open',
    category: 'Languages',
    access: 'guest',
    kind: 'react',
    accent: 'var(--activity-reader)',
    tags: ['reading', 'languages', 'wpm', 'kokoro', 'audio', 'fluency'],
    version: '1.0.0',
    sizeLabel: 'Built in',
  },
  {
    id: 'dictation',
    name: 'Dictation',
    tagline: 'Listen, transcribe, and compare',
    description:
      'Listen to a sentence, write it down, and compare it with the original. Includes B1 to C1 levels and British and American voices.',
    icon: 'headphones',
    category: 'Languages',
    access: 'guest',
    kind: 'react',
    accent: 'var(--activity-dictation)',
    tags: ['dictation', 'languages', 'listening', 'kokoro', 'transcription'],
    version: '1.0.0',
    sizeLabel: '16 KB',
  },
  {
    id: 'pomodoro', name: 'Practice Timer', tagline: 'Focus and take regular breaks',
    description: 'Use a shared focus timer while reading, listening, and completing English practice tasks.',
    icon: 'timer', category: 'Languages', access: 'guest', kind: 'react', accent: 'var(--activity-timer)',
    tags: ['focus', 'practice', 'timer', 'pomodoro'], version: '1.0.0', sizeLabel: 'Built in',
  },
  {
    id: 'tasks', name: 'Practice Tasks', tagline: 'Plan your English practice',
    description: 'Create, edit, complete, and organize your own English-learning goals on this device.',
    icon: 'tasks', category: 'Languages', access: 'guest', kind: 'react', accent: 'var(--activity-tasks)',
    tags: ['tasks', 'practice', 'goals', 'study'], version: '1.0.0', sizeLabel: 'Built in',
  },
  {
    id: 'translator', name: 'English Translator', tagline: 'Translate short passages into English',
    description: 'Translate source text into English using an external service and review the result.',
    icon: 'translate', category: 'Languages', access: 'guest', kind: 'react', accent: 'var(--activity-translator)',
    tags: ['translation', 'vocabulary', 'writing'], version: '1.0.0', sizeLabel: 'Built in',
  },
  {
    id: 'sentence-practice', name: 'Sentence Practice', tagline: 'Write Spanish sentences in English',
    description: 'Read a Spanish sentence, write its meaning in English, and compare with example translations.',
    icon: 'writing', category: 'Languages', access: 'guest', kind: 'react', accent: 'var(--activity-writing)',
    tags: ['translation', 'writing', 'sentences', 'practice'], version: '1.0.0', sizeLabel: 'Built in',
  }
]

export const appById = (id: string) => catalog.find((a) => a.id === id)

/** Resolve saved app IDs without changing the stored library. */
export const installedApps = (ids: string[]): MiniApp[] =>
  ids.map(appById).filter((app): app is MiniApp => app !== undefined)

/** Categories present in the catalog, in order of appearance. */
export const activeCategories = (): Category[] => [
  ...new Set(catalog.map((a) => a.category)),
]
