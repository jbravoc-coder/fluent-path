import type { Category } from '../types'

export const categoryLabels: Record<Category, string> = { Languages: 'Languages' }
export const labelOf = (category: Category) => categoryLabels[category]
