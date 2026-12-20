import { NavLink } from 'react-router-dom'
import { House, Settings } from 'lucide-react'

const tabs = [
  { to: '/home', en: 'Home', Icon: House, end: true },
  { to: '/profile', en: 'Settings', Icon: Settings },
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
