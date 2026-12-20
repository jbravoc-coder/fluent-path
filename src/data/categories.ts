import type { Category } from '../types'

/** Labels for catalog categories. */
export const categoryLabels: Record<Category, string> = {
  Productivity: 'Productivity',
  Utilities: 'Utilities',
  Finance: 'Finance',
  Learning: 'Learning',
  Languages: 'Languages',
  Health: 'Health',
  Social: 'Social',
  Legal: 'Legal',
  Business: 'Business',
  Experimental: 'Experimental',
}

export const labelOf = (c: Category) => categoryLabels[c]
