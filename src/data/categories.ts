import type { Category } from '../types'

/** Etiquetas de categoría del catálogo. Añadir aquí al abrir nuevas verticales. */
export const categoryLabels: Record<Category, string> = {
  Productivity: 'Productividad',
  Utilities: 'Utilidades',
  Finance: 'Finanzas',
  Learning: 'Aprendizaje',
  Languages: 'Idiomas',
  Health: 'Salud',
  Social: 'Social',
  Legal: 'Legal',
  Business: 'Negocios',
  Experimental: 'Experimental',
}

export const labelOf = (c: Category) => categoryLabels[c]
