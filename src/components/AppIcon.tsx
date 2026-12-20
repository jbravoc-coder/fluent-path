import { BookOpen, Headphones, Languages, ListChecks, Timer } from 'lucide-react'
import type { AppIconName } from '../types'

const icons = { 'book-open': BookOpen, headphones: Headphones, timer: Timer, tasks: ListChecks, translate: Languages }

export default function AppIcon({ name, size = 24, strokeWidth = 1.7 }: { name: AppIconName; size?: number; strokeWidth?: number }) {
  const Icon = icons[name]
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}
