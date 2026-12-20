import { useEffect, useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'

export default function ShareSheet({
  url,
  title,
  onClose,
}: {
  url: string
  title: string
  onClose: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const select = () => {
    input.current?.focus()
    input.current?.select()
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      select()
      try {
        document.execCommand('copy')
        setCopied(true)
      } catch {
        setCopied(false)
      }
    }
  }

  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label={`Compartir ${title}`} onClick={onClose}>
      <div className="share-modal" onClick={(e) => e.stopPropagation()}>
        <div className="share-head">
          <div>
            <p className="share-eyebrow">Compartir</p>
            <h3>{title}</h3>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={17} />
          </button>
        </div>
        <p className="note">
          Copia el enlace. Quien lo abra verá esta app dentro de Mini, con su propio estado y
          sesión.
        </p>
        <div className="share-row">
          <input ref={input} className="share-input" value={url} readOnly onFocus={select} onClick={select} />
          <button className="btn btn--primary btn--sm" onClick={copy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>
    </div>
  )
}
