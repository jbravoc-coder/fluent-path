import { useEffect } from 'react'
import { Check } from 'lucide-react'
import { useToast } from '../state/toast'

export default function Toast() {
  const message = useToast((s) => s.message)
  const tone = useToast((s) => s.tone)
  const hide = useToast((s) => s.hide)

  useEffect(() => {
    if (!message) return
    const t = window.setTimeout(hide, 2200)
    return () => window.clearTimeout(t)
  }, [message, hide])

  if (!message) return null

  return (
    <div className={`toast toast--${tone}`} role="status" aria-live="polite">
      <span className="toast-icon" aria-hidden="true">
        <Check size={14} strokeWidth={2.2} />
      </span>
      {message}
    </div>
  )
}
