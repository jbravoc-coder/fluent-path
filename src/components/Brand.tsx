import { Link } from 'react-router-dom'

export default function Brand({
  to = '/home',
  subtitle = 'FluentPath',
  variant = 'dark',
}: {
  to?: string
  subtitle?: string
  variant?: 'dark' | 'light'
}) {
  return (
    <Link to={to} className={`brand${variant === 'light' ? ' brand--light' : ''}`} aria-label="English Lab — inicio">
      <img className="brand-logo" src="/icon.svg" alt="" width={32} height={32} />
      <span>
        <span className="brand-name">English Lab</span>
        <span className="brand-sub">{subtitle}</span>
      </span>
    </Link>
  )
}
