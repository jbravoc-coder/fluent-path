import { useLocale } from '../state/locale'
import { NavLink } from 'react-router-dom'
import { House, Library as LibraryIcon, ShoppingBag, Smartphone, User } from 'lucide-react'

const tabs = [
  { to: '/home', label: 'Inicio', en: 'Home', Icon: House, end: true },
  { to: '/store', label: 'Tienda', en: 'Store', Icon: ShoppingBag },
  { to: '/library', label: 'Biblioteca', en: 'Library', Icon: LibraryIcon },
  { to: '/feed', label: 'Feed', en: 'Feed', Icon: Smartphone },
  { to: '/profile', label: 'Perfil', en: 'Profile', Icon: User },
]

export default function Nav() {
  const locale = useLocale((s) => s.locale)
  return (
    <nav className="nav" aria-label={locale === 'en' ? 'Main navigation' : 'Navegación principal'}>
      {tabs.map(({ to, label, en, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon" aria-hidden="true">
            <Icon size={20} strokeWidth={1.8} />
          </span>
          {locale === 'en' ? en : label}
        </NavLink>
      ))}
    </nav>
  )
}
