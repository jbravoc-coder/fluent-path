import {
  Banknote,
  BriefcaseBusiness,
  FileText,
  BookOpen,
  Calculator,
  FlaskConical,
  Headphones,
  HeartPulse,
  NotebookPen,
  QrCode,
  ReceiptText,
  Scale,
  Sparkles,
  Timer,
  Users,
  Wallet,
} from 'lucide-react'
import type { AppIconName } from '../types'

/** Registro de iconos disponibles para las apps del catálogo. */
const icons = {
  'book-open': BookOpen,
  headphones: Headphones,
  timer: Timer,
  calculator: Calculator,
  wallet: Wallet,
  'heart-pulse': HeartPulse,
  users: Users,
  'flask-conical': FlaskConical,
  'notebook-pen': NotebookPen,
  sparkles: Sparkles,
  'qr-code': QrCode,
  receipt: ReceiptText,
  banknote: Banknote,
  scale: Scale,
  briefcase: BriefcaseBusiness,
  'file-text': FileText,
}

export default function AppIcon({
  name,
  size = 24,
  strokeWidth = 1.7,
}: {
  name: AppIconName
  size?: number
  strokeWidth?: number
}) {
  const Icon = icons[name]
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}
