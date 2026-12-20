import { useEffect } from 'react'
import { useLocale } from './state/locale'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Nav from './components/Nav'
import Toast from './components/Toast'
import Home from './screens/Home'
import Store from './screens/Store'
import Library from './screens/Library'
import Feed from './screens/Feed'
import Profile from './screens/Profile'
import Login from './screens/Login'
import AppHost from './screens/AppHost'
import AuthCallback from './screens/AuthCallback'
import { useLibrary } from './state/library'
import { appById } from './data/catalog'

export default function App() {
  const { pathname } = useLocation()
  const locale = useLocale((s) => s.locale)
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  const startupApp = useLibrary((s) => s.startupApp)
  const startup = startupApp && appById(startupApp) ? startupApp : null
  const chrome = ['/', '/home', '/store', '/library', '/feed', '/profile'].includes(pathname)

  return (
    <div className="app-frame">
      <Routes>
        <Route path="/" element={startup ? <Navigate to={`/app/${startup}`} replace /> : <Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/store" element={<Store />} />
        <Route path="/library" element={<Library />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/login" element={<Login />} />
        <Route path="/app/:id" element={<AppHost />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      {chrome && <Nav />}
      <Toast />
    </div>
  )
}
