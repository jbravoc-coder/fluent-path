import { NavLink } from 'react-router-dom'
import { House, Library as LibraryIcon, ShoppingBag, Smartphone, User } from 'lucide-react'

const tabs = [
  { to: '/home', en: 'Home', Icon: House, end: true },
  { to: '/store', en: 'Store', Icon: ShoppingBag },
  { to: '/library', en: 'Library', Icon: LibraryIcon },
  { to: '/feed', en: 'Feed', Icon: Smartphone },
  { to: '/profile', en: 'Profile', Icon: User },
]

export default function Nav() {
  return (
    <nav className="nav" aria-label={'Main navigation'}>
      {tabs.map(({ to, en, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
          <span className="nav-icon" aria-hidden="true">
            <Icon size={20} strokeWidth={1.8} />
          </span>
          {en}
        </NavLink>
      ))}
    </nav>
  )
}
